/** Arquivos na web: baixa pelo navegador; lê o arquivo escolhido. */
import * as DocumentPicker from 'expo-document-picker';

export type ShareResult = 'shared' | 'unavailable';

export async function shareTextFile(
  fileName: string,
  mimeType: string,
  content: string,
): Promise<ShareResult> {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'shared';
}

export async function pickTextFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return asset.file ? asset.file.text() : (await fetch(asset.uri)).text();
}
