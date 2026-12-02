import { t } from '@/i18n';
import { ScreenPlaceholder } from '@/ui/components/screen-placeholder';

/** Scanner em tela cheia (Fases 6 e 7). */
export default function ScannerScreen() {
  return (
    <ScreenPlaceholder
      title={t.tabs.scanner}
      description={t.placeholders.scanner}
      icon="camera-outline"
    />
  );
}
