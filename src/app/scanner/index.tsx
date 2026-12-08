import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
  type BarcodeSettings,
} from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDb } from '@/db/db-context';
import { normalizeBarcode } from '@/features/barcode/gtin';
import { lookupBarcode, savePreparedProduct, type LookupResult } from '@/features/barcode/lookup';
import { useDiaryTarget } from '@/features/diary/params';
import { useProfile } from '@/features/profile/use-profile';
import { ImageTooLargeError, prepareImage } from '@/features/scanner/image';
import { runLabelScan } from '@/features/scanner/label-session';
import { FROM_SCANNER } from '@/features/scanner/pick';
import { runScan } from '@/features/scanner/session';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { SegmentedControl } from '@/ui/components/segmented-control';
import { TextField } from '@/ui/components/text-field';
import { useTheme } from '@/ui/hooks/use-theme';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

type ScanTab = 'dish' | 'barcode' | 'label';
type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/** Cores fixas sobre a imagem da câmera (escura nos dois temas). */
const OVERLAY = { text: '#ffffff', dim: 'rgba(0,0,0,0.55)', frame: 'rgba(255,255,255,0.85)' };

/** Tipos de código de produto (§7.8). */
const BARCODE_SETTINGS: BarcodeSettings = { barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] };
/** A câmera repete a mesma leitura várias vezes por segundo: o mesmo código é ignorado por 2 s. */
export const REPEAT_WINDOW_MS = 2000;

/** Resultado da busca que fica na tela (encontrado abre o produto direto). */
type PanelResult = Exclude<LookupResult, { kind: 'found' }>;

function initialTab(value: string | string[] | undefined): ScanTab {
  return value === 'barcode' || value === 'label' ? value : 'dish';
}

/** Scanner em tela cheia (§8.4): Prato (IA) · Código de barras (§7.8) · Rótulo (§7.9). */
export default function ScannerScreen() {
  const db = useDb();
  const profile = useProfile();
  const target = useDiaryTarget(profile?.mealsConfig);
  const params = useLocalSearchParams<{ tab?: string }>();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  // Última leitura aceita e quando ela foi vista por último (a câmera repete o mesmo código).
  const lastRead = useRef<{ code: string; at: number } | null>(null);
  const searching = useRef(false);
  // Muda a cada busca e ao cancelar (ou fechar o scanner): resposta de busca velha não abre nada.
  const lookupSeq = useRef(0);
  const [tab, setTab] = useState<ScanTab>(() => initialTab(params.tab));
  const [torch, setTorch] = useState(false);
  const [ready, setReady] = useState(false);
  /** Foto sendo preparada ou produto sendo buscado (este pode ser cancelado). */
  const [busy, setBusy] = useState<'photo' | 'lookup' | null>(null);
  const [cameraFailed, setCameraFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Código que levou ao rótulo ("produto não encontrado" → "Fotografar o rótulo").
  const [labelBarcode, setLabelBarcode] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelResult | null>(null);
  const [typing, setTyping] = useState(false);
  const [typedCode, setTypedCode] = useState('');
  const [typedError, setTypedError] = useState<string | null>(null);

  const openFood = (id: string) =>
    router.push({
      pathname: '/diario/alimento/[id]',
      params: { id, date: target.date, meal: target.meal, from: FROM_SCANNER },
    });

  const newFood = (p: { barcode?: string | null; name?: string | null; brand?: string | null }) =>
    router.push({
      pathname: '/diario/novo-alimento',
      params: {
        date: target.date,
        meal: target.meal,
        from: FROM_SCANNER,
        ...(p.barcode ? { barcode: p.barcode } : {}),
        ...(p.name ? { name: p.name } : {}),
        ...(p.brand ? { brand: p.brand } : {}),
      },
    });

  const changeTab = (next: ScanTab) => {
    setTab(next);
    setError(null);
    setPanel(null);
    setTyping(false);
    setLabelBarcode(null);
  };

  const sendPhoto = async (uri: string) => {
    setBusy('photo');
    setError(null);
    try {
      const image = await prepareImage(uri);
      const draft = { data: image.base64, mediaType: 'image/jpeg' as const };
      if (tab === 'label') {
        void runLabelScan(db, { image: draft, previewUri: image.uri, barcode: labelBarcode });
        router.push({
          pathname: '/scanner/rotulo',
          params: { date: target.date, meal: target.meal },
        });
      } else {
        void runScan(
          db,
          {
            mode: 'photo',
            image: draft,
            previewUri: image.uri,
            width: image.width,
            height: image.height,
          },
          target,
        );
        router.push('/scanner/revisar');
      }
    } catch (e) {
      setError(e instanceof ImageTooLargeError ? t.scanner.imageTooLarge : t.scanner.imageError);
    } finally {
      setBusy(null);
    }
  };

  const shoot = async () => {
    if (busy || !ready) return;
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.9, exif: false });
      if (photo) await sendPhoto(photo.uri);
    } catch {
      setError(t.scanner.imageError);
    }
  };

  const pickFromGallery = async () => {
    if (busy) return;
    let uri: string | undefined;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
      });
      uri = result.canceled ? undefined : result.assets[0]?.uri;
    } catch {
      setError(t.scanner.imageError);
      return;
    }
    if (uri) await sendPhoto(uri);
  };

  const describe = () =>
    router.push({
      pathname: '/scanner/descrever',
      params: { date: target.date, meal: target.meal },
    });

  const search = async (code: string) => {
    if (searching.current) return;
    searching.current = true;
    const seq = ++lookupSeq.current;
    setBusy('lookup');
    setError(null);
    setPanel(null);
    try {
      const result = await lookupBarcode(db, code);
      if (seq !== lookupSeq.current) return;
      if (result.kind === 'found') openFood(result.food.id);
      else setPanel(result);
    } catch {
      // Falha local (banco): a busca não chegou a acontecer.
      if (seq === lookupSeq.current) setError(t.barcode.lookupError);
    } finally {
      if (seq === lookupSeq.current) {
        searching.current = false;
        setBusy(null);
      }
    }
  };

  /** "Cancelar" durante a busca (rede lenta): volta a ler, sem abrir o resultado depois. */
  const cancelSearch = () => {
    lookupSeq.current += 1;
    searching.current = false;
    holdLastCode();
    setBusy(null);
  };

  /**
   * O mesmo código só conta de novo depois de sair do quadro por 2 s: cada leitura repetida
   * renova a espera. Assim, ao voltar do produto com a embalagem ainda na frente, ele não reabre.
   */
  const onBarcode = ({ data, type }: BarcodeScanningResult) => {
    const code = normalizeBarcode(data, type);
    if (!code || searching.current) return;
    const now = Date.now();
    const last = lastRead.current;
    lastRead.current = { code, at: now };
    if (last && last.code === code && now - last.at < REPEAT_WINDOW_MS) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    void search(code);
  };

  /** Renova a espera do último código (volta ao scanner, "Ler outro código"). */
  const holdLastCode = () => {
    const last = lastRead.current;
    if (last) lastRead.current = { code: last.code, at: Date.now() };
  };

  const submitTyped = () => {
    const code = normalizeBarcode(typedCode);
    if (!code) {
      setTypedError(t.barcode.invalidCode);
      return;
    }
    setTypedError(null);
    setTyping(false);
    void search(code);
  };

  const usePrepared = (result: Extract<PanelResult, { kind: 'incomplete' }>) => {
    const food = savePreparedProduct(db, result.ean, result.product);
    if (food) {
      setPanel(null);
      openFood(food.id);
    }
  };

  const photographLabel = (code: string) => {
    changeTab('label');
    setLabelBarcode(code);
  };

  // Fechar o scanner no meio de uma busca: a resposta não abre o produto depois.
  useEffect(() => {
    const seq = lookupSeq;
    return () => {
      seq.current += 1;
    };
  }, []);

  // Ao voltar ao scanner (ex.: do produto aberto), o último código espera de novo.
  useEffect(() => {
    const last = lastRead.current;
    if (focused && last) lastRead.current = { code: last.code, at: Date.now() };
  }, [focused]);

  const granted = permission?.granted ?? false;
  const showCamera = granted && focused && !cameraFailed;
  // "Pronta" vale para uma montagem do CameraView: ao sair do foco ele é desmontado, e ao voltar
  // o disparo espera o novo onCameraReady (ajuste de estado durante a renderização).
  const [cameraShown, setCameraShown] = useState(showCamera);
  if (cameraShown !== showCamera) {
    setCameraShown(showCamera);
    setReady(false);
  }
  const scanning = tab === 'barcode' && !busy && !panel && !typing;
  const shutterDisabled = !showCamera || !ready || busy !== null;

  return (
    <View style={styles.root} testID="scanner-screen">
      {showCamera ? (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={tab === 'barcode' ? BARCODE_SETTINGS : undefined}
          onBarcodeScanned={scanning ? onBarcode : undefined}
          onCameraReady={() => setReady(true)}
          onMountError={() => setCameraFailed(true)}
        />
      ) : null}

      <View style={[styles.top, { paddingTop: insets.top + spacing.one }]}>
        <View style={styles.topRow}>
          <RoundButton
            icon="close"
            label={t.scanner.close}
            onPress={() => router.back()}
            testID="scanner-close"
          />
          {showCamera ? (
            <RoundButton
              icon={torch ? 'flash' : 'flash-off'}
              label={torch ? t.scanner.flashOff : t.scanner.flashOn}
              onPress={() => setTorch((v) => !v)}
              testID="scanner-flash"
            />
          ) : null}
        </View>
        <SegmentedControl
          options={[
            { key: 'dish', label: t.scanner.modes.dish },
            { key: 'barcode', label: t.scanner.modes.barcode },
            { key: 'label', label: t.scanner.modes.label },
          ]}
          value={tab}
          onChange={changeTab}
          accessibilityLabel={t.scanner.modesLabel}
          testID="scanner-tabs"
        />
      </View>

      <View style={styles.middle}>
        {panel ? (
          <ResultPanel
            result={panel}
            onRetry={() => void search(panel.ean)}
            onPrepared={usePrepared}
            onLabel={() => photographLabel(panel.ean)}
            onManual={() =>
              newFood({
                barcode: panel.ean,
                name: panel.kind === 'incomplete' ? panel.name : null,
                brand: panel.kind === 'incomplete' ? panel.brand : null,
              })
            }
            onAnother={() => {
              holdLastCode();
              setPanel(null);
            }}
          />
        ) : typing ? (
          <TypeCodePanel
            value={typedCode}
            error={typedError}
            onChange={(text) => {
              setTypedCode(text);
              setTypedError(null);
            }}
            onSubmit={submitTyped}
            onCancel={() => setTyping(false)}
          />
        ) : !granted || cameraFailed ? (
          <PermissionPanel
            failed={cameraFailed}
            canAskAgain={permission?.canAskAgain ?? true}
            onRequest={() => void requestPermission()}
          />
        ) : (
          <>
            <View
              style={[
                styles.frame,
                tab === 'barcode' ? styles.frameBarcode : null,
                tab === 'label' ? styles.frameLabel : null,
                { borderColor: OVERLAY.frame },
              ]}
            />
            <Text style={[styles.hint, { backgroundColor: OVERLAY.dim }]} testID="scanner-hint">
              {tab === 'barcode'
                ? t.barcode.hint
                : tab === 'label'
                  ? t.labelScan.hint
                  : t.scanner.hint}
            </Text>
            {tab === 'label' && labelBarcode ? (
              <Text
                style={[styles.hint, { backgroundColor: OVERLAY.dim }]}
                testID="scanner-label-barcode">
                {t.foodForm.barcode(labelBarcode)}
              </Text>
            ) : null}
          </>
        )}
        {error ? (
          <Text
            style={[styles.notice, { backgroundColor: OVERLAY.dim }]}
            accessibilityRole="alert"
            testID="scanner-error">
            {error}
          </Text>
        ) : null}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.two }]}>
        {tab === 'barcode' ? (
          <SideButton
            icon="keyboard-outline"
            label={t.barcode.typeCode}
            hint={t.barcode.typeCodeHint}
            onPress={() => {
              setPanel(null);
              setTyping(true);
            }}
            testID="scanner-type-code"
          />
        ) : (
          <SideButton
            icon="image-multiple-outline"
            label={t.scanner.gallery}
            hint={t.scanner.galleryHint}
            onPress={() => void pickFromGallery()}
            testID="scanner-gallery"
          />
        )}
        {tab === 'barcode' ? (
          <View style={styles.shutterSpace}>
            <MaterialCommunityIcons name="barcode-scan" size={40} color={OVERLAY.text} />
          </View>
        ) : (
          <Pressable
            onPress={() => void shoot()}
            disabled={shutterDisabled}
            accessibilityRole="button"
            accessibilityLabel={tab === 'label' ? t.labelScan.shutter : t.scanner.shutter}
            accessibilityState={{ disabled: shutterDisabled }}
            style={({ pressed }) => [
              styles.shutter,
              { opacity: !showCamera ? 0.4 : pressed ? 0.7 : 1 },
            ]}
            testID="scanner-shutter">
            {busy ? <ActivityIndicator color="#000000" /> : <View style={styles.shutterInner} />}
          </Pressable>
        )}
        {tab === 'dish' ? (
          <SideButton
            icon="text-box-outline"
            label={t.scanner.describe}
            hint={t.scanner.describeHintShort}
            onPress={describe}
            testID="scanner-describe"
          />
        ) : (
          <SideButton
            icon="pencil-outline"
            label={t.labelScan.manual}
            hint={t.labelScan.manualHint}
            onPress={() => newFood({ barcode: tab === 'label' ? labelBarcode : null })}
            testID="scanner-manual"
          />
        )}
      </View>

      {busy ? (
        <View style={[StyleSheet.absoluteFill, styles.busy]} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={OVERLAY.text} />
          <Text style={styles.busyText}>
            {busy === 'lookup' ? t.barcode.searching : t.scanner.preparing}
          </Text>
          {busy === 'lookup' ? (
            <Button
              label={t.common.cancel}
              variant="secondary"
              onPress={cancelSearch}
              testID="barcode-cancel"
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Produto não encontrado, cadastro incompleto ou falha na busca, com o que dá para fazer. */
function ResultPanel({
  result,
  onRetry,
  onPrepared,
  onLabel,
  onManual,
  onAnother,
}: {
  result: PanelResult;
  onRetry: () => void;
  onPrepared: (result: Extract<PanelResult, { kind: 'incomplete' }>) => void;
  onLabel: () => void;
  onManual: () => void;
  onAnother: () => void;
}) {
  const colors = useTheme();
  const title =
    result.kind === 'not_found'
      ? t.barcode.notFoundTitle
      : result.kind === 'incomplete'
        ? t.barcode.incompleteTitle
        : null;
  const text =
    result.kind === 'not_found'
      ? t.barcode.notFoundText(result.ean)
      : result.kind === 'incomplete'
        ? result.name
          ? t.barcode.incompleteText(result.name)
          : t.barcode.incompleteNameless
        : t.barcode.errors[result.code];
  return (
    <View
      style={[styles.panel, { backgroundColor: colors.surface }]}
      accessibilityLiveRegion="polite"
      testID={`barcode-${result.kind}`}>
      {title ? (
        <Text accessibilityRole="header" style={[styles.panelTitle, { color: colors.text }]}>
          {title}
        </Text>
      ) : null}
      <Text
        style={[styles.panelText, { color: colors.text }]}
        accessibilityRole={result.kind === 'error' ? 'alert' : 'text'}>
        {text}
      </Text>
      {result.kind === 'error' ? (
        <Button label={t.barcode.retry} onPress={onRetry} testID="barcode-retry" />
      ) : (
        <>
          {result.kind === 'incomplete' && result.hasPrepared ? (
            <Button
              label={t.barcode.usePrepared}
              onPress={() => onPrepared(result)}
              testID="barcode-prepared"
            />
          ) : null}
          <Button
            label={t.barcode.photographLabel}
            onPress={onLabel}
            variant={result.kind === 'incomplete' && result.hasPrepared ? 'secondary' : 'primary'}
            testID="barcode-label"
          />
          <Button
            label={t.barcode.fillManually}
            onPress={onManual}
            variant="secondary"
            testID="barcode-manual"
          />
        </>
      )}
      <Button
        label={t.barcode.scanAnother}
        onPress={onAnother}
        variant="ghost"
        testID="barcode-another"
      />
    </View>
  );
}

/** Digitar o código: para embalagem amassada ou câmera que não lê. */
function TypeCodePanel({
  value,
  error,
  onChange,
  onSubmit,
  onCancel,
}: {
  value: string;
  error: string | null;
  onChange: (text: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const colors = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: colors.surface }]} testID="barcode-typing">
      <TextField
        label={t.barcode.codeLabel}
        value={value}
        onChangeText={onChange}
        placeholder={t.barcode.codePlaceholder}
        keyboardType="number-pad"
        maxLength={16}
        error={error ?? undefined}
        testID="barcode-code"
      />
      <Button label={t.barcode.search} onPress={onSubmit} testID="barcode-search" />
      <Button label={t.common.cancel} onPress={onCancel} variant="ghost" />
    </View>
  );
}

function PermissionPanel({
  failed,
  canAskAgain,
  onRequest,
}: {
  failed: boolean;
  canAskAgain: boolean;
  onRequest: () => void;
}) {
  return (
    <View style={styles.permission} testID="scanner-permission">
      <MaterialCommunityIcons name="camera-outline" size={40} color={OVERLAY.text} />
      <Text style={styles.permissionTitle} accessibilityRole="header">
        {t.scanner.permissionTitle}
      </Text>
      <Text style={styles.permissionText}>
        {failed
          ? t.scanner.cameraError
          : canAskAgain
            ? t.scanner.permissionText
            : t.scanner.permissionDenied}
      </Text>
      {failed ? null : canAskAgain ? (
        <Button label={t.scanner.permissionButton} onPress={onRequest} testID="scanner-allow" />
      ) : (
        <Button
          label={t.scanner.permissionSettings}
          onPress={() => void Linking.openSettings()}
          testID="scanner-settings"
        />
      )}
    </View>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: Icon;
  label: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.round, { opacity: pressed ? 0.7 : 1 }]}
      testID={testID}>
      <MaterialCommunityIcons name={icon} size={24} color={OVERLAY.text} />
    </Pressable>
  );
}

function SideButton({
  icon,
  label,
  hint,
  onPress,
  testID,
}: {
  icon: Icon;
  label: string;
  hint: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={hint}
      style={({ pressed }) => [styles.side, { opacity: pressed ? 0.7 : 1 }]}
      testID={testID}>
      <MaterialCommunityIcons name={icon} size={26} color={OVERLAY.text} />
      <Text style={styles.sideLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  top: { paddingHorizontal: spacing.two, gap: spacing.one },
  topRow: { flexDirection: 'row', justifyContent: 'space-between' },
  round: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: OVERLAY.dim,
  },
  middle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.two,
    padding: spacing.two,
  },
  frame: {
    width: '86%',
    aspectRatio: 1,
    maxWidth: 420,
    borderWidth: 2,
    borderRadius: radius.card * 2,
    borderStyle: 'dashed',
  },
  frameBarcode: { aspectRatio: 1.8, borderRadius: radius.card },
  frameLabel: { width: '70%', aspectRatio: 0.75, maxWidth: 340, borderRadius: radius.card },
  hint: {
    color: OVERLAY.text,
    fontSize: fontSize.small,
    textAlign: 'center',
    paddingHorizontal: spacing.two,
    paddingVertical: spacing.one,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  notice: {
    color: OVERLAY.text,
    fontSize: fontSize.body,
    textAlign: 'center',
    padding: spacing.two,
    borderRadius: radius.md,
    overflow: 'hidden',
    maxWidth: 420,
  },
  panel: {
    width: '100%',
    maxWidth: 420,
    gap: spacing.two,
    padding: spacing.three,
    borderRadius: radius.card,
  },
  panelTitle: { fontSize: fontSize.title, fontWeight: '700' },
  panelText: { fontSize: fontSize.body },
  permission: { alignItems: 'center', gap: spacing.two, maxWidth: 360 },
  permissionTitle: {
    color: OVERLAY.text,
    fontSize: fontSize.title,
    fontWeight: '700',
    textAlign: 'center',
  },
  permissionText: { color: OVERLAY.text, fontSize: fontSize.body, textAlign: 'center' },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: spacing.two,
    backgroundColor: OVERLAY.dim,
  },
  side: { alignItems: 'center', gap: 2, minWidth: 72, minHeight: minTouchTarget + 12 },
  sideLabel: { color: OVERLAY.text, fontSize: fontSize.small },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: OVERLAY.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterSpace: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: OVERLAY.text },
  busy: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.two,
    backgroundColor: OVERLAY.dim,
  },
  busyText: { color: OVERLAY.text, fontSize: fontSize.body },
});
