import type { LocaleStrings } from "./en.js";

export const es: LocaleStrings = {
  deployContract: "Desplegar contrato",
  uploadContractCode: "Subir código del contrato",
  readsBalance: (account: string, token: string) =>
    `Consulta el saldo de ${account} en el token ${token}`,
  readsAllowance: (account: string, spender: string, token: string) =>
    `Consulta la autorización de ${account} para ${spender} en el token ${token}`,
  readsDecimals: (token: string) => `Consulta los decimales del token ${token}`,
  readsName: (token: string) => `Consulta el nombre del token ${token}`,
  readsSymbol: (token: string) => `Consulta el símbolo del token ${token}`,
  callFunction: (fn: string, contract: string) =>
    `Llamar a ${fn} en el contrato ${contract}`,
  spendToken: (amount: string, symbol: string) => `Envías ${amount} ${symbol}`,
  receiveToken: (amount: string, symbol: string) =>
    `Recibes ${amount} ${symbol}`,
  authorizeCalls: (calls: number, contracts: number) =>
    `Autorizas ${calls} ${calls === 1 ? "llamada" : "llamadas"} en ${contracts} ${contracts === 1 ? "contrato" : "contratos"}`,
  simulationFailed: (error: string) => `La simulación falló: ${error}`,
  simulationUnavailable:
    "Simulación no disponible. El resumen puede estar incompleto.",
  classicPayment: (amount: string, asset: string, destination: string) =>
    `Enviar ${amount} ${asset} a ${destination}`,
  classicChangeTrust: (asset: string, limit: string) =>
    `Establecer línea de confianza para ${asset} (límite ${limit})`,
  classicRevokeTrust: (asset: string) =>
    `Eliminar línea de confianza para ${asset}`,
  extendFootprintTtl: (extendTo: number, entryCount: number) =>
    `Extender TTL a ${extendTo} ledgers para ${entryCount} ${entryCount === 1 ? "entrada" : "entradas"} del ledger`,
  restoreFootprint: (entryCount: number) =>
    `Restaurar ${entryCount} ${entryCount === 1 ? "entrada archivada" : "entradas archivadas"} del ledger`,
};
