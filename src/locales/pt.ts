import type { LocaleStrings } from "./en.js";

export const pt: LocaleStrings = {
  deployContract: "Implantar contrato",
  uploadContractCode: "Enviar código do contrato",
  readsBalance: (account: string, token: string) =>
    `Consulta o saldo de ${account} no token ${token}`,
  readsAllowance: (account: string, spender: string, token: string) =>
    `Consulta a permissão de ${account} para ${spender} no token ${token}`,
  readsDecimals: (token: string) => `Consulta os decimais do token ${token}`,
  readsName: (token: string) => `Consulta o nome do token ${token}`,
  readsSymbol: (token: string) => `Consulta o símbolo do token ${token}`,
  callFunction: (fn: string, contract: string) =>
    `Chamar ${fn} no contrato ${contract}`,
  spendToken: (amount: string, symbol: string) =>
    `Você gasta ${amount} ${symbol}`,
  receiveToken: (amount: string, symbol: string) =>
    `Você recebe ${amount} ${symbol}`,
  authorizeCalls: (calls: number, contracts: number) =>
    `Você autoriza ${calls} ${calls === 1 ? "chamada" : "chamadas"} em ${contracts} ${contracts === 1 ? "contrato" : "contratos"}`,
  simulationFailed: (error: string) => `A simulação falhou: ${error}`,
  simulationUnavailable:
    "Simulação indisponível. O resumo pode estar incompleto.",
  classicPayment: (amount: string, asset: string, destination: string) =>
    `Enviar ${amount} ${asset} para ${destination}`,
  classicChangeTrust: (asset: string, limit: string) =>
    `Definir linha de confiança para ${asset} (limite ${limit})`,
  classicRevokeTrust: (asset: string) =>
    `Remover linha de confiança para ${asset}`,
  extendFootprintTtl: (extendTo: number, entryCount: number) =>
    `Estender TTL para ${extendTo} ledgers para ${entryCount} ${entryCount === 1 ? "entrada" : "entradas"} do ledger`,
  restoreFootprint: (entryCount: number) =>
    `Restaurar ${entryCount} ${entryCount === 1 ? "entrada arquivada" : "entradas arquivadas"} do ledger`,
};
