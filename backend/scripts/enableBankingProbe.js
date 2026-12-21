/**
 * Essai jetable d'Enable Banking sur son propre compte : vérifier ce que la banque renvoie avant d'intégrer le suivi des dons.
 * Lecture seule, rien n'est écrit en base. A supprimer une fois l'intégration faite.
 *
 * Variables (dans la ligne de commande ou backend/.env) :
 *   EB_APP_ID    identifiant de l'application (le nom du fichier .pem)
 *   EB_KEY_PATH  chemin de la clé privée, à garder HORS du dépôt
 *   EB_REDIRECT  adresse de retour enregistrée sur l'application
 *
 *   node scripts/enableBankingProbe.js banks bourso      banques françaises dont le nom contient « bourso »
 *   node scripts/enableBankingProbe.js auth <banque>     adresse à ouvrir pour autoriser l'accès
 *   node scripts/enableBankingProbe.js session <code>    échange le code reçu contre la liste des comptes
 *   node scripts/enableBankingProbe.js tx <uid> [depuis] mouvements d'un compte (depuis : YYYY-MM-DD, 30 jours par défaut)
 */
import 'dotenv/config';
import fs from 'fs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const API = 'https://api.enablebanking.com';
const { EB_APP_ID, EB_KEY_PATH, EB_REDIRECT } = process.env;

const call = async (path, body) => {
  const token = jwt.sign({ iss: 'enablebanking.com', aud: 'api.enablebanking.com' }, fs.readFileSync(EB_KEY_PATH), {
    algorithm: 'RS256',
    keyid: EB_APP_ID,
    expiresIn: '1h',
  });
  const response = await fetch(`${API}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status} ${path} : ${text}`);
  return JSON.parse(text);
};

const banks = async (filter = '') => {
  const { aspsps } = await call('/aspsps?country=FR');
  return aspsps.filter((bank) => bank.name.toLowerCase().includes(filter.toLowerCase()));
};

const commands = {
  async banks(filter) {
    for (const { name, psu_types, maximum_consent_validity } of await banks(filter)) {
      console.log(`${name} | ${psu_types.join(', ')} | accès : ${Math.floor(maximum_consent_validity / 86400)} jours`);
    }
  },

  async auth(name) {
    const bank = (await banks(name)).find((item) => item.name === name);
    if (!bank) throw new Error(`Banque inconnue : ${name} (voir la commande banks)`);
    const validUntil = new Date(Date.now() + (bank.maximum_consent_validity - 60) * 1000).toISOString();
    const { url } = await call('/auth', {
      access: { valid_until: validUntil },
      aspsp: { name, country: 'FR' },
      state: crypto.randomUUID(),
      redirect_url: EB_REDIRECT,
      psu_type: 'personal',
    });
    console.log(url);
  },

  async session(code) {
    const { accounts, access } = await call('/sessions', { code });
    console.log(`Accès valable jusqu'au ${access.valid_until}`);
    for (const account of accounts) {
      const iban = account.account_id?.iban;
      console.log(`${account.uid} | ${account.cash_account_type} | ${account.name} | IBAN …${iban?.slice(-4) ?? '?'}`);
    }
  },

  async tx(uid, from = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)) {
    let key;
    do {
      const query = new URLSearchParams({ date_from: from, ...(key && { continuation_key: key }) });
      const page = await call(`/accounts/${uid}/transactions?${query}`);
      // L'enregistrement complet : c'est ce qu'on veut regarder
      console.log(JSON.stringify(page.transactions, null, 2));
      key = page.continuation_key;
    } while (key);
  },
};

const [command, ...args] = process.argv.slice(2);
if (!commands[command] || !EB_APP_ID || !EB_KEY_PATH) {
  console.error('Usage : voir l’en-tête du fichier (EB_APP_ID, EB_KEY_PATH et EB_REDIRECT sont requis)');
  process.exit(1);
}
await commands[command](...args).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
