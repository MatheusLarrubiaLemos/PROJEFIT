/**
 * Arquivos no celular: grava no cache e abre o "Compartilhar" do sistema (salvar no Drive,
 * mandar por e-mail…); lê o arquivo escolhido pelo seletor de documentos.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type ShareResult = 'shared' | 'unavailable';

export async function shareTextFile(
  fileName: string,
  mimeType: string,
  content: string,
): Promise<ShareResult> {
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName });
  return 'shared';
}

/** Texto do arquivo escolhido, ou `null` se a pessoa cancelou. */
export async function pickTextFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    // Alguns gerenciadores de arquivo do Android não marcam .json como application/json.
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return new File(asset.uri).text();
}
