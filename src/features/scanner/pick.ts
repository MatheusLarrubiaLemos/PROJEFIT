/** Parâmetro da busca aberta por "Adicionar item" na revisão: o alimento tocado entra na revisão. */
export const SCAN_PICK = 'scan';

/** A busca foi aberta pela revisão do scanner? (aceita os parâmetros crus da rota) */
export function isScanPick(params: object | undefined): boolean {
  return params !== undefined && 'pick' in params && params.pick === SCAN_PICK;
}

/**
 * Telas do diário abertas a partir do scanner (produto lido, rótulo, cadastro à mão): o scanner é
 * um modal em tela cheia, então elas também abrem como modal, por cima dele.
 */
export const FROM_SCANNER = 'scanner';

export function isFromScanner(params: object | undefined): boolean {
  return params !== undefined && 'from' in params && params.from === FROM_SCANNER;
}

/** Parâmetro da busca aberta pelo editor de receita: o alimento tocado vira ingrediente. */
export const RECIPE_PICK = 'recipe';
