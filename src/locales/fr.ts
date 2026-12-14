import type { LocaleStrings } from "./en.js";

export const fr: LocaleStrings = {
  deployContract: "Déployer le contrat",
  uploadContractCode: "Téléverser le code du contrat",
  readsBalance: (account: string, token: string) =>
    `Lit le solde de ${account} sur le jeton ${token}`,
  readsAllowance: (account: string, spender: string, token: string) =>
    `Lit l'allocation de ${account} pour ${spender} sur le jeton ${token}`,
  readsDecimals: (token: string) => `Lit les décimales du jeton ${token}`,
  readsName: (token: string) => `Lit le nom du jeton ${token}`,
  readsSymbol: (token: string) => `Lit le symbole du jeton ${token}`,
  callFunction: (fn: string, contract: string) =>
    `Appeler ${fn} sur le contrat ${contract}`,
  spendToken: (amount: string, symbol: string) =>
    `Vous dépensez ${amount} ${symbol}`,
  receiveToken: (amount: string, symbol: string) =>
    `Vous recevez ${amount} ${symbol}`,
  authorizeCalls: (calls: number, contracts: number) =>
    `Vous autorisez ${calls} ${calls === 1 ? "appel" : "appels"} sur ${contracts} ${contracts === 1 ? "contrat" : "contrats"}`,
  simulationFailed: (error: string) => `Échec de la simulation : ${error}`,
  simulationUnavailable:
    "Simulation indisponible. Le résumé peut être incomplet.",
  classicPayment: (amount: string, asset: string, destination: string) =>
    `Envoyer ${amount} ${asset} à ${destination}`,
  classicChangeTrust: (asset: string, limit: string) =>
    `Définir la ligne de confiance pour ${asset} (limite ${limit})`,
  classicRevokeTrust: (asset: string) =>
    `Supprimer la ligne de confiance pour ${asset}`,
  extendFootprintTtl: (extendTo: number, entryCount: number) =>
    `Prolonger le TTL à ${extendTo} ledgers pour ${entryCount} ${entryCount === 1 ? "entrée" : "entrées"} du ledger`,
  restoreFootprint: (entryCount: number) =>
    `Restaurer ${entryCount} ${entryCount === 1 ? "entrée archivée" : "entrées archivées"} du ledger`,
};
