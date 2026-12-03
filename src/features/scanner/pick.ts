/** Parâmetro da busca aberta por "Adicionar item" na revisão: o alimento tocado entra na revisão. */
export const SCAN_PICK = 'scan';

/** A busca foi aberta pela revisão do scanner? (aceita os parâmetros crus da rota) */
export function isScanPick(params: object | undefined): boolean {
  return params !== undefined && 'pick' in params && params.pick === SCAN_PICK;
}
