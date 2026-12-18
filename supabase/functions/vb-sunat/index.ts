// @ts-nocheck
/* =====================================================================
   vb-sunat · Control administrativo › Ventas y boletas · Envío directo a SUNAT
   (SEE del contribuyente). Supabase Edge Function.

   Acciones (POST JSON):
     { accion: "enviar", boleta_id }  envía una boleta (sendBill) y guarda el CDR
     { accion: "diario" }             envía pendientes, comunica bajas y consulta tickets
   Quién puede llamarla: usuarios con ctl_can_access() o el cron con x-cron-secret.

   Secretos (Supabase › Edge Functions › Secrets). Nunca en el código ni en GitHub:
     SUNAT_SOL_USUARIO    usuario secundario de Clave SOL (en pruebas: MODDATOS)
     SUNAT_SOL_CLAVE      su contraseña (en pruebas: moddatos)
     SUNAT_CERT_PFX_B64   certificado digital (.pfx / .p12) en base64
     SUNAT_CERT_CLAVE     contraseña del certificado
     VB_CRON_SECRET       clave del envío automático diario
   SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase solo.
   ===================================================================== */
import { SignedXml } from "npm:xml-crypto@6.4.0";
import forge from "npm:node-forge@1.3.1";
import JSZip from "npm:jszip@3.10.1";
import { createClient } from "npm:@supabase/supabase-js@2";

const ENDPOINT = {
  pruebas: "https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService",
  produccion: "https://e-factura.sunat.gob.pe/ol-ti-itcpfegem/billService",
};
const NS_DS = "http://www.w3.org/2000/09/xmldsig#";

/* ---------- utilidades ---------- */
export const x = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const m2 = (n) => Number(n).toFixed(2);
const limaNow = () => new Date(Date.now() - 5 * 3600e3); // Perú no tiene horario de verano
const limaDate = (d = limaNow()) => d.toISOString().slice(0, 10);
const limaTime = (iso) => new Date(new Date(iso).getTime() - 5 * 3600e3).toISOString().slice(11, 19);
export const docId = (b) => `${b.serie}-${b.correlativo}`;
// Inafecto: tributo 9998 INA FRE, afectación 30. Exonerado: 9997 EXO VAT, afectación 20.
const TRIB = { Inafecto: { id: "9998", name: "INA", type: "FRE", af: "30", pago: "03" }, Exonerado: { id: "9997", name: "EXO", type: "VAT", af: "20", pago: "02" } };

/* importe en letras (leyenda 1000) */
export function enLetras(n) {
  const U = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE", "DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISÉIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE", "VEINTE", "VEINTIUNO", "VEINTIDÓS", "VEINTITRÉS", "VEINTICUATRO", "VEINTICINCO", "VEINTISÉIS", "VEINTISIETE", "VEINTIOCHO", "VEINTINUEVE"];
  const D = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
  const C = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];
  const dos = (v) => (v < 30 ? U[v] : D[Math.floor(v / 10)] + (v % 10 ? " Y " + U[v % 10] : ""));
  const tres = (v) => (v === 100 ? "CIEN" : (C[Math.floor(v / 100)] + (v % 100 ? " " + dos(v % 100) : "")).trim());
  const un = (t) => t.replace(/VEINTIUNO$/, "VEINTIÚN").replace(/UNO$/, "UN");
  const ent = (v) => { if (v === 0) return "CERO"; let t = ""; const mi = Math.floor(v / 1e6), k = Math.floor((v % 1e6) / 1000), r = v % 1000;
    if (mi) t += (mi === 1 ? "UN MILLÓN" : un(ent(mi)) + " MILLONES") + " "; if (k) t += (k === 1 ? "MIL" : un(tres(k)) + " MIL") + " "; if (r) t += tres(r); return t.trim(); };
  const c = Math.round(Number(n) * 100);
  return `${ent(Math.floor(c / 100))} CON ${String(c % 100).padStart(2, "0")}/100 SOLES`;
}

/* ---------- XML UBL 2.1 de la boleta (tipo 03) ---------- */
const sigBlock = (e) => `<cac:Signature><cbc:ID>IDSignKC</cbc:ID><cac:SignatoryParty><cac:PartyIdentification><cbc:ID>${x(e.ruc)}</cbc:ID></cac:PartyIdentification><cac:PartyName><cbc:Name><![CDATA[${e.razon_social}]]></cbc:Name></cac:PartyName></cac:SignatoryParty><cac:DigitalSignatureAttachment><cac:ExternalReference><cbc:URI>#SignatureKC</cbc:URI></cac:ExternalReference></cac:DigitalSignatureAttachment></cac:Signature>`;
const NS_UBL = `xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ds="${NS_DS}" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2"`;
/* transferencia a título gratuito: total 0, valor referencial con tributo 9996 GRA (afectación 37 inafecto / 21 exonerado) */
const GRA = { id: "9996", name: "GRA", type: "FRE" };
export function boletaXml(e, b) {
  if (b.tipo === "Gratuito") return boletaGratuitaXml(e, b);
  const t = TRIB[b.afectacion] || TRIB.Inafecto, tot = m2(b.total), P = 'currencyID="PEN"';
  const tax = (pct) => `<cac:TaxTotal><cbc:TaxAmount ${P}>0.00</cbc:TaxAmount><cac:TaxSubtotal><cbc:TaxableAmount ${P}>${tot}</cbc:TaxableAmount><cbc:TaxAmount ${P}>0.00</cbc:TaxAmount><cac:TaxCategory>${pct ? `<cbc:Percent>0</cbc:Percent><cbc:TaxExemptionReasonCode>${t.af}</cbc:TaxExemptionReasonCode>` : ""}<cac:TaxScheme><cbc:ID>${t.id}</cbc:ID><cbc:Name>${t.name}</cbc:Name><cbc:TaxTypeCode>${t.type}</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" ${NS_UBL}>` +
    `<ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>` +
    `<cbc:UBLVersionID>2.1</cbc:UBLVersionID><cbc:CustomizationID>2.0</cbc:CustomizationID><cbc:ID>${docId(b)}</cbc:ID>` +
    `<cbc:IssueDate>${b.fecha_emision}</cbc:IssueDate><cbc:IssueTime>${limaTime(b.created_at)}</cbc:IssueTime><cbc:DueDate>${b.fecha_emision}</cbc:DueDate>` +
    `<cbc:InvoiceTypeCode listID="0101">03</cbc:InvoiceTypeCode><cbc:Note languageLocaleID="1000"><![CDATA[${enLetras(b.total)}]]></cbc:Note><cbc:Note><![CDATA[${b.comentario}]]></cbc:Note>` +
    `<cbc:DocumentCurrencyCode>PEN</cbc:DocumentCurrencyCode><cbc:LineCountNumeric>1</cbc:LineCountNumeric>` + sigBlock(e) +
    `<cac:AccountingSupplierParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="6">${x(e.ruc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName><![CDATA[${e.razon_social}]]></cbc:RegistrationName><cac:RegistrationAddress><cbc:AddressTypeCode>0000</cbc:AddressTypeCode><cac:AddressLine><cbc:Line><![CDATA[${e.direccion}]]></cbc:Line></cac:AddressLine></cac:RegistrationAddress></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>` +
    `<cac:AccountingCustomerParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="${b.cli_tipo_doc === "RUC" ? "6" : "1"}">${x(b.cli_num_doc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName><![CDATA[${b.cli_nombre}]]></cbc:RegistrationName><cac:RegistrationAddress><cac:AddressLine><cbc:Line><![CDATA[${b.cli_direccion} - ${b.cli_distrito} - ${b.cli_provincia} - ${b.cli_departamento}]]></cbc:Line></cac:AddressLine></cac:RegistrationAddress></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty>` +
    tax(false) +
    `<cac:LegalMonetaryTotal><cbc:LineExtensionAmount ${P}>${tot}</cbc:LineExtensionAmount><cbc:TaxInclusiveAmount ${P}>${tot}</cbc:TaxInclusiveAmount><cbc:PayableAmount ${P}>${tot}</cbc:PayableAmount></cac:LegalMonetaryTotal>` +
    `<cac:InvoiceLine><cbc:ID>1</cbc:ID><cbc:InvoicedQuantity unitCode="NIU">1</cbc:InvoicedQuantity><cbc:LineExtensionAmount ${P}>${tot}</cbc:LineExtensionAmount>` +
    `<cac:PricingReference><cac:AlternativeConditionPrice><cbc:PriceAmount ${P}>${tot}</cbc:PriceAmount><cbc:PriceTypeCode>01</cbc:PriceTypeCode></cac:AlternativeConditionPrice></cac:PricingReference>` +
    tax(true) +
    `<cac:Item><cbc:Description><![CDATA[${b.prod_descripcion} - ${b.lote_texto}]]></cbc:Description><cac:SellersItemIdentification><cbc:ID>${x(b.prod_codigo)}</cbc:ID></cac:SellersItemIdentification></cac:Item>` +
    `<cac:Price><cbc:PriceAmount ${P}>${tot}</cbc:PriceAmount></cac:Price></cac:InvoiceLine></Invoice>`;
}

function boletaGratuitaXml(e, b) {
  const ref = m2(b.valor_ref || 0), cero = m2(0), P = 'currencyID="PEN"', af = b.afectacion === "Exonerado" ? "21" : "37";
  const tax = (pct) => `<cac:TaxTotal><cbc:TaxAmount ${P}>0.00</cbc:TaxAmount><cac:TaxSubtotal><cbc:TaxableAmount ${P}>${ref}</cbc:TaxableAmount><cbc:TaxAmount ${P}>0.00</cbc:TaxAmount><cac:TaxCategory>${pct ? `<cbc:Percent>0</cbc:Percent><cbc:TaxExemptionReasonCode>${af}</cbc:TaxExemptionReasonCode>` : ""}<cac:TaxScheme><cbc:ID>${GRA.id}</cbc:ID><cbc:Name>${GRA.name}</cbc:Name><cbc:TaxTypeCode>${GRA.type}</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" ${NS_UBL}>` +
    `<ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>` +
    `<cbc:UBLVersionID>2.1</cbc:UBLVersionID><cbc:CustomizationID>2.0</cbc:CustomizationID><cbc:ID>${docId(b)}</cbc:ID>` +
    `<cbc:IssueDate>${b.fecha_emision}</cbc:IssueDate><cbc:IssueTime>${limaTime(b.created_at)}</cbc:IssueTime><cbc:DueDate>${b.fecha_emision}</cbc:DueDate>` +
    `<cbc:InvoiceTypeCode listID="0101">03</cbc:InvoiceTypeCode><cbc:Note languageLocaleID="1000"><![CDATA[${enLetras(0)}]]></cbc:Note>` +
    `<cbc:Note languageLocaleID="1002"><![CDATA[TRANSFERENCIA GRATUITA DE UN BIEN Y/O SERVICIO PRESTADO GRATUITAMENTE]]></cbc:Note><cbc:Note><![CDATA[${b.comentario}]]></cbc:Note>` +
    `<cbc:DocumentCurrencyCode>PEN</cbc:DocumentCurrencyCode><cbc:LineCountNumeric>1</cbc:LineCountNumeric>` + sigBlock(e) +
    `<cac:AccountingSupplierParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="6">${x(e.ruc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName><![CDATA[${e.razon_social}]]></cbc:RegistrationName><cac:RegistrationAddress><cbc:AddressTypeCode>0000</cbc:AddressTypeCode><cac:AddressLine><cbc:Line><![CDATA[${e.direccion}]]></cbc:Line></cac:AddressLine></cac:RegistrationAddress></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>` +
    `<cac:AccountingCustomerParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="${b.cli_tipo_doc === "RUC" ? "6" : "1"}">${x(b.cli_num_doc)}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName><![CDATA[${b.cli_nombre}]]></cbc:RegistrationName><cac:RegistrationAddress><cac:AddressLine><cbc:Line><![CDATA[${b.cli_direccion} - ${b.cli_distrito} - ${b.cli_provincia} - ${b.cli_departamento}]]></cbc:Line></cac:AddressLine></cac:RegistrationAddress></cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty>` +
    tax(false) +
    `<cac:LegalMonetaryTotal><cbc:LineExtensionAmount ${P}>${cero}</cbc:LineExtensionAmount><cbc:TaxInclusiveAmount ${P}>${cero}</cbc:TaxInclusiveAmount><cbc:PayableAmount ${P}>${cero}</cbc:PayableAmount></cac:LegalMonetaryTotal>` +
    `<cac:InvoiceLine><cbc:ID>1</cbc:ID><cbc:InvoicedQuantity unitCode="NIU">1</cbc:InvoicedQuantity><cbc:LineExtensionAmount ${P}>${ref}</cbc:LineExtensionAmount>` +
    `<cac:PricingReference><cac:AlternativeConditionPrice><cbc:PriceAmount ${P}>${ref}</cbc:PriceAmount><cbc:PriceTypeCode>02</cbc:PriceTypeCode></cac:AlternativeConditionPrice></cac:PricingReference>` +
    tax(true) +
    `<cac:Item><cbc:Description><![CDATA[${b.prod_descripcion} - ${b.lote_texto}]]></cbc:Description><cac:SellersItemIdentification><cbc:ID>${x(b.prod_codigo)}</cbc:ID></cac:SellersItemIdentification></cac:Item>` +
    `<cac:Price><cbc:PriceAmount ${P}>${cero}</cbc:PriceAmount></cac:Price></cac:InvoiceLine></Invoice>`;
}

/* ---------- Resumen diario para dar de baja boletas (estado 3) ---------- */
export function bajaXml(e, id, fechaRef, fechaEmi, boletas) {
  const P = 'currencyID="PEN"';
  const lines = boletas.map((b, i) => { const t = TRIB[b.afectacion] || TRIB.Inafecto;
    return `<sac:SummaryDocumentsLine><cbc:LineID>${i + 1}</cbc:LineID><cbc:DocumentTypeCode>03</cbc:DocumentTypeCode><cbc:ID>${docId(b)}</cbc:ID>` +
      `<cac:AccountingCustomerParty><cbc:CustomerAssignedAccountID>${x(b.cli_num_doc)}</cbc:CustomerAssignedAccountID><cbc:AdditionalAccountID>${b.cli_tipo_doc === "RUC" ? "6" : "1"}</cbc:AdditionalAccountID></cac:AccountingCustomerParty>` +
      `<cac:Status><cbc:ConditionCode>3</cbc:ConditionCode></cac:Status><sac:TotalAmount ${P}>${m2(b.total)}</sac:TotalAmount>` +
      `<sac:BillingPayment><cbc:PaidAmount ${P}>${m2(b.total)}</cbc:PaidAmount><cbc:InstructionID>${t.pago}</cbc:InstructionID></sac:BillingPayment>` +
      `<cac:TaxTotal><cbc:TaxAmount ${P}>0.00</cbc:TaxAmount><cac:TaxSubtotal><cbc:TaxAmount ${P}>0.00</cbc:TaxAmount><cac:TaxCategory><cac:TaxScheme><cbc:ID>1000</cbc:ID><cbc:Name>IGV</cbc:Name><cbc:TaxTypeCode>VAT</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal></sac:SummaryDocumentsLine>`; }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<SummaryDocuments xmlns="urn:sunat:names:specification:ubl:peru:schema:xsd:SummaryDocuments-1" ${NS_UBL} xmlns:sac="urn:sunat:names:specification:ubl:peru:schema:xsd:SunatAggregateComponents-1">` +
    `<ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>` +
    `<cbc:UBLVersionID>2.0</cbc:UBLVersionID><cbc:CustomizationID>1.1</cbc:CustomizationID><cbc:ID>${id}</cbc:ID><cbc:ReferenceDate>${fechaRef}</cbc:ReferenceDate><cbc:IssueDate>${fechaEmi}</cbc:IssueDate>` + sigBlock(e) +
    `<cac:AccountingSupplierParty><cbc:CustomerAssignedAccountID>${x(e.ruc)}</cbc:CustomerAssignedAccountID><cbc:AdditionalAccountID>6</cbc:AdditionalAccountID><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName><![CDATA[${e.razon_social}]]></cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>` +
    lines + `</SummaryDocuments>`;
}

/* ---------- certificado y firma XMLDSig (RSA-SHA1, como pide SUNAT) ---------- */
export function leerPfx(b64, clave) {
  const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(forge.util.decode64(b64)), clave);
  const key = (p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] || [])[0] || (p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] || [])[0];
  const cert = (p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [])[0];
  if (!key || !cert) throw new Error("El certificado no tiene clave privada o certificado");
  return { keyPem: forge.pki.privateKeyToPem(key.key), certPem: forge.pki.certificateToPem(cert.cert), vence: cert.cert.validity.notAfter };
}
export function firmar(xml, cert) {
  const sig = new SignedXml({ privateKey: cert.keyPem, publicCert: cert.certPem,
    signatureAlgorithm: NS_DS + "rsa-sha1", canonicalizationAlgorithm: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315" });
  sig.addReference({ xpath: "/*", transforms: [NS_DS + "enveloped-signature"], digestAlgorithm: NS_DS + "sha1", isEmptyUri: true });
  sig.computeSignature(xml, { prefix: "ds", attrs: { Id: "SignatureKC" }, location: { reference: "//*[local-name(.)='ExtensionContent']", action: "append" } });
  const out = sig.getSignedXml(), hash = (/<ds:DigestValue>([^<]+)<\/ds:DigestValue>/.exec(out) || [])[1] || "";
  return { xml: out, hash };
}

/* ---------- SOAP con SUNAT ---------- */
async function zipB64(nombre, xml) { const z = new JSZip(); z.file(nombre + ".xml", xml); return await z.generateAsync({ type: "base64", compression: "DEFLATE" }); }
async function unzipXml(b64) { const z = await JSZip.loadAsync(b64, { base64: true }); const f = Object.values(z.files).find((f) => /\.xml$/i.test(f.name)); return f ? await f.async("string") : ""; }
const tag = (s, t) => (new RegExp(`<(?:[\\w-]+:)?${t}[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?${t}>`).exec(s) || [])[1];
async function soap(env, ruc, cuerpo) {
  const user = Deno.env.get("SUNAT_SOL_USUARIO"), pass = Deno.env.get("SUNAT_SOL_CLAVE");
  const body = `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ser="http://service.sunat.gob.pe" xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd"><soapenv:Header><wsse:Security><wsse:UsernameToken><wsse:Username>${x(ruc + user)}</wsse:Username><wsse:Password>${x(pass)}</wsse:Password></wsse:UsernameToken></wsse:Security></soapenv:Header><soapenv:Body>${cuerpo}</soapenv:Body></soapenv:Envelope>`;
  const r = await fetch(ENDPOINT[env], { method: "POST", headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: "" }, body });
  const t = await r.text();
  const fault = tag(t, "faultstring");
  if (fault !== undefined) { const fc = tag(t, "faultcode") || ""; const code = (/(\d{4})/.exec(fc + " " + fault) || [])[1] || ""; return { fault: true, code, msg: fault.trim(), raw: t }; }
  return { fault: false, raw: t };
}
/* lee el CDR (constancia de recepción) */
export function leerCdr(xml) {
  const code = (tag(xml, "ResponseCode") || "").trim(), desc = (tag(xml, "Description") || "").trim();
  const notas = [...xml.matchAll(/<(?:[\w-]+:)?Note[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?Note>/g)].map((m) => m[1].trim());
  const n = Number(code);
  return { code, msg: [desc, ...notas].filter(Boolean).join(" | "), estado: n === 0 ? (notas.length ? "Observada" : "Aceptada") : n >= 4000 ? "Observada" : "Rechazada" };
}
/* clasifica un error de SUNAT: 0100-1999 = problema temporal o de envío (se reintenta), 2000-3999 = rechazo, 4000+ = observación */
export function clasificar(code) { const n = Number(code); if (n === 1033) return "Aceptada"; if (n >= 2000 && n < 4000) return "Rechazada"; if (n >= 4000) return "Observada"; return "Pendiente"; }

/* ---------- servidor ---------- */
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret" } });

async function handler(req) {
  if (req.method === "OPTIONS") return json({ ok: true });
  const url = Deno.env.get("SUPABASE_URL"), svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const db = createClient(url, svc, { auth: { persistSession: false } });
  // permiso: cron con su clave o usuario con acceso a Control
  const cron = req.headers.get("x-cron-secret"), cs = Deno.env.get("VB_CRON_SECRET");
  let quien = "cron";
  if (!(cs && cron && cron === cs)) {
    const auth = req.headers.get("Authorization") || "";
    const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const ok = await user.rpc("ctl_can_access");
    if (ok.error || ok.data !== true) return json({ error: "Sin permiso" }, 403);
    const u = await user.auth.getUser(); quien = u.data?.user?.id || "usuario";
  }
  let p = {}; try { p = await req.json(); } catch (_) {}
  const emp = (await db.from("vb_empresa").select("*").eq("id", 1).single()).data;
  if (!emp) return json({ error: "Faltan los datos de la empresa" }, 400);
  let cert;
  try { cert = leerPfx(Deno.env.get("SUNAT_CERT_PFX_B64") || "", Deno.env.get("SUNAT_CERT_CLAVE") || ""); }
  catch (e) { await avisar(db, "vb:sunat:cert:" + limaDate(), "Envío a SUNAT detenido", "No se pudo leer el certificado digital: " + e.message); return json({ error: "Certificado: " + e.message }, 500); }
  const env = emp.entorno === "produccion" ? "produccion" : "pruebas";
  try {
    if (p.accion === "enviar") return json(await enviarBoleta(db, emp, cert, env, p.boleta_id, quien));
    if (p.accion === "diario") return json(await diario(db, emp, cert, env, quien));
    return json({ error: "Acción desconocida" }, 400);
  } catch (e) { return json({ error: String(e && e.message || e) }, 500); }
}

async function guardar(db, ruta, contenido, tipo) {
  const r = await db.storage.from("vb-docs").upload(ruta, new Blob([contenido], { type: tipo }), { upsert: true });
  if (r.error) throw new Error("Storage: " + r.error.message);
  return ruta;
}
async function registrar(db, o) { await db.from("vb_envios_sunat").insert(o); }
async function avisar(db, key, titulo, cuerpo) {
  const { data: us } = await db.rpc("vb_admins");
  for (const u of us || []) {
    const ya = await db.from("notifications").select("id").eq("user_id", u.id).eq("dedupe", key).limit(1);
    if (!(ya.data || []).length) await db.from("notifications").insert({ user_id: u.id, kind: "urgent", title: titulo, body: cuerpo, dedupe: key });
  }
}

/* envía una boleta con sendBill (SUNAT acepta boletas una por una y responde al momento con el CDR) */
async function enviarBoleta(db, emp, cert, env, id, quien) {
  const { data: b } = await db.from("vb_boletas").select("*").eq("id", id).single();
  if (!b) throw new Error("Boleta no encontrada");
  // boleta anterior (ya emitida en SUNAT antes de este sistema): nunca se reenvía
  if (b.externa || b.estado_sunat === "Externa") return { estado: "Externa", mensaje: "Boleta anterior: ya está en SUNAT, no se reenvía" };
  if (b.sunat_entorno === env && ["Aceptada", "Observada"].includes(b.estado_sunat)) return { estado: b.estado_sunat, mensaje: "Ya estaba enviada" };
  const nombre = `${emp.ruc}-03-${docId(b)}`, f = firmar(boletaXml(emp, b), cert);
  const xmlPath = await guardar(db, `${env}/xml/${nombre}.xml`, f.xml, "application/xml");
  const r = await soap(env, emp.ruc, `<ser:sendBill><fileName>${nombre}.zip</fileName><contentFile>${await zipB64(nombre, f.xml)}</contentFile></ser:sendBill>`);
  let upd = { xml_path: xmlPath, hash: f.hash, sunat_entorno: env };
  if (r.fault) {
    const est = clasificar(r.code);
    upd = { ...upd, estado_sunat: est, sunat_codigo: r.code, sunat_mensaje: r.msg };
  } else {
    const cdrB64 = (tag(r.raw, "applicationResponse") || "").trim(), cdrXml = await unzipXml(cdrB64), c = leerCdr(cdrXml);
    const cdrPath = await guardar(db, `${env}/cdr/R-${nombre}.xml`, cdrXml, "application/xml");
    upd = { ...upd, estado_sunat: c.estado, sunat_codigo: c.code, sunat_mensaje: c.msg, cdr_path: cdrPath };
  }
  if (b.anulada) delete upd.estado_sunat; // una anulada mantiene su marca; la baja va aparte
  await db.from("vb_boletas").update(upd).eq("id", id);
  await registrar(db, { tipo: "boleta", entorno: env, boletas: [id], archivo: nombre, estado: upd.estado_sunat || "Enviada", codigo: upd.sunat_codigo, mensaje: upd.sunat_mensaje, por: quien });
  if (upd.estado_sunat === "Rechazada" || upd.estado_sunat === "Pendiente")
    await avisar(db, `vb:sunat:${id}:${upd.estado_sunat}:${upd.sunat_codigo}`, `Boleta ${docId(b)} ${upd.estado_sunat === "Rechazada" ? "rechazada" : "no se pudo enviar"}`, `${upd.sunat_codigo || ""} ${upd.sunat_mensaje || ""}`.trim());
  return { estado: upd.estado_sunat, codigo: upd.sunat_codigo, mensaje: upd.sunat_mensaje };
}

/* tarea diaria: 1) pendientes, 2) bajas de anuladas, 3) consulta de tickets */
async function diario(db, emp, cert, env, quien) {
  const res = { enviadas: 0, bajas: 0, tickets: 0, errores: [] };
  const { data: pend } = await db.from("vb_boletas").select("id,estado_sunat,sunat_entorno,anulada").or(`estado_sunat.eq.Pendiente,sunat_entorno.is.null,sunat_entorno.neq.${env}`).not("estado_sunat", "in", "(Rechazada,Externa)").order("correlativo").limit(200);
  for (const b of pend || []) {
    if (b.anulada && !b.sunat_entorno) continue; // anulada antes de enviarse: no se envía; no necesita baja
    try { await enviarBoleta(db, emp, cert, env, b.id, quien); res.enviadas++; } catch (e) { res.errores.push(String(e.message || e)); }
  }
  // bajas: anuladas que SUNAT ya recibió y aún no tienen baja en este entorno
  const { data: an } = await db.from("vb_boletas").select("*").eq("anulada", true).eq("sunat_entorno", env).in("estado_sunat", ["Aceptada", "Observada"]).is("baja_estado", null).limit(500);
  const porFecha = {}; (an || []).forEach((b) => (porFecha[b.fecha_emision] = porFecha[b.fecha_emision] || []).push(b));
  const hoy = limaDate().replace(/-/g, "");
  for (const [fecha, L] of Object.entries(porFecha)) {
    const { count } = await db.from("vb_envios_sunat").select("id", { count: "exact", head: true }).eq("tipo", "baja").like("archivo", `%RC-${hoy}-%`);
    const id = `RC-${hoy}-${(count || 0) + 1}`, nombre = `${emp.ruc}-${id}`, f = firmar(bajaXml(emp, id, fecha, limaDate(), L), cert);
    await guardar(db, `${env}/xml/${nombre}.xml`, f.xml, "application/xml");
    const r = await soap(env, emp.ruc, `<ser:sendSummary><fileName>${nombre}.zip</fileName><contentFile>${await zipB64(nombre, f.xml)}</contentFile></ser:sendSummary>`);
    const ticket = r.fault ? null : (tag(r.raw, "ticket") || "").trim();
    await registrar(db, { tipo: "baja", entorno: env, boletas: L.map((b) => b.id), fecha_ref: fecha, archivo: nombre, ticket, estado: r.fault ? "Error" : "Procesando", codigo: r.code || null, mensaje: r.fault ? r.msg : "Ticket " + ticket, por: quien });
    if (!r.fault) { await db.from("vb_boletas").update({ baja_estado: "Enviada", baja_ticket: ticket }).in("id", L.map((b) => b.id)); res.bajas += L.length; }
    else { res.errores.push(r.msg); await avisar(db, `vb:sunat:baja:${nombre}`, "No se pudo comunicar una baja a SUNAT", r.msg); }
  }
  // tickets en proceso
  const { data: tk } = await db.from("vb_envios_sunat").select("*").eq("estado", "Procesando").eq("entorno", env).limit(100);
  for (const t of tk || []) {
    const r = await soap(env, emp.ruc, `<ser:getStatus><ticket>${x(t.ticket)}</ticket></ser:getStatus>`);
    if (r.fault) { await db.from("vb_envios_sunat").update({ intentos: (t.intentos || 0) + 1, mensaje: r.msg }).eq("id", t.id); continue; }
    const sc = (tag(r.raw, "statusCode") || "").trim();
    if (sc === "98") continue; // SUNAT aún procesa
    const cont = (tag(r.raw, "content") || "").trim(), cdr = cont ? await unzipXml(cont) : "", c = cdr ? leerCdr(cdr) : { code: sc, msg: "Sin CDR", estado: "Rechazada" };
    if (cdr) await guardar(db, `${env}/cdr/R-${t.archivo}.xml`, cdr, "application/xml");
    const okBaja = sc === "0" && c.estado !== "Rechazada";
    await db.from("vb_envios_sunat").update({ estado: okBaja ? "Aceptado" : "Rechazado", codigo: c.code, mensaje: c.msg, intentos: (t.intentos || 0) + 1 }).eq("id", t.id);
    if (t.tipo === "baja") {
      await db.from("vb_boletas").update(okBaja ? { baja_estado: "Aceptada", estado_sunat: "Anulada" } : { baja_estado: null, sunat_mensaje: "Baja rechazada: " + c.msg }).in("id", t.boletas);
      if (!okBaja) await avisar(db, `vb:sunat:baja:${t.archivo}:r`, "SUNAT rechazó una baja", c.msg);
    }
    res.tickets++;
  }
  return res;
}

if (typeof Deno !== "undefined" && Deno.serve) Deno.serve(handler);
