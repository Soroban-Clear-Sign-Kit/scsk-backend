import type { LocaleStrings } from "./en.js";

export const de: LocaleStrings = {
  deployContract: "Vertrag bereitstellen",
  uploadContractCode: "Vertragscode hochladen",
  readsBalance: (account: string, token: string) =>
    `Liest das Guthaben von ${account} für Token ${token}`,
  readsAllowance: (account: string, spender: string, token: string) =>
    `Liest die Freigabe von ${account} für ${spender} bei Token ${token}`,
  readsDecimals: (token: string) =>
    `Liest die Dezimalstellen von Token ${token}`,
  readsName: (token: string) => `Liest den Namen von Token ${token}`,
  readsSymbol: (token: string) => `Liest das Symbol von Token ${token}`,
  callFunction: (fn: string, contract: string) =>
    `${fn} auf Vertrag ${contract} aufrufen`,
  spendToken: (amount: string, symbol: string) =>
    `Sie geben ${amount} ${symbol} aus`,
  receiveToken: (amount: string, symbol: string) =>
    `Sie erhalten ${amount} ${symbol}`,
  authorizeCalls: (calls: number, contracts: number) =>
    `Sie autorisieren ${calls} ${calls === 1 ? "Aufruf" : "Aufrufe"} über ${contracts} ${contracts === 1 ? "Vertrag" : "Verträge"}`,
  simulationFailed: (error: string) => `Simulation fehlgeschlagen: ${error}`,
  simulationUnavailable:
    "Simulation nicht verfügbar. Die Zusammenfassung ist möglicherweise unvollständig.",
  classicPayment: (amount: string, asset: string, destination: string) =>
    `${amount} ${asset} an ${destination} senden`,
  classicChangeTrust: (asset: string, limit: string) =>
    `Trustline für ${asset} festlegen (Limit ${limit})`,
  classicRevokeTrust: (asset: string) => `Trustline für ${asset} entfernen`,
  extendFootprintTtl: (extendTo: number, entryCount: number) =>
    `TTL auf ${extendTo} Ledger für ${entryCount} ${entryCount === 1 ? "Ledgereintrag" : "Ledgereinträge"} verlängern`,
  restoreFootprint: (entryCount: number) =>
    `${entryCount} ${entryCount === 1 ? "archivierten Ledgereintrag" : "archivierte Ledgereinträge"} wiederherstellen`,
};
