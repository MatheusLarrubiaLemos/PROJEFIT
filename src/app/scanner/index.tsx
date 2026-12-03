import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDb } from '@/db/db-context';
import { useDiaryTarget } from '@/features/diary/params';
import { useProfile } from '@/features/profile/use-profile';
import { ImageTooLargeError, prepareImage } from '@/features/scanner/image';
import { runScan } from '@/features/scanner/session';
import { t } from '@/i18n';
import { Button } from '@/ui/components/button';
import { SegmentedControl } from '@/ui/components/segmented-control';
import { fontSize, minTouchTarget, radius, spacing } from '@/ui/theme';

type ScanTab = 'dish' | 'barcode' | 'label';

/** Cores fixas sobre a imagem da câmera (escura nos dois temas). */
const OVERLAY = { text: '#ffffff', dim: 'rgba(0,0,0,0.55)', frame: 'rgba(255,255,255,0.85)' };

/** Scanner em tela cheia (§8.4): Prato (IA) agora; código de barras e rótulo na Fase 7. */
export default function ScannerScreen() {
  const db = useDb();
  const profile = useProfile();
  const target = useDiaryTarget(profile?.mealsConfig);
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [tab, setTab] = useState<ScanTab>('dish');
  const [torch, setTorch] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cameraFailed, setCameraFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyze = async (uri: string) => {
    setBusy(true);
    setError(null);
    try {
      const image = await prepareImage(uri);
      void runScan(
        db,
        {
          mode: 'photo',
          image: { data: image.base64, mediaType: 'image/jpeg' },
          previewUri: image.uri,
        },
        target,
      );
      router.push('/scanner/revisar');
    } catch (e) {
      setError(e instanceof ImageTooLargeError ? t.scanner.imageTooLarge : t.scanner.imageError);
    } finally {
      setBusy(false);
    }
  };

  const shoot = async () => {
    if (busy || !ready) return;
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.9, exif: false });
      if (photo) await analyze(photo.uri);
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
    if (uri) await analyze(uri);
  };

  const describe = () =>
    router.push({
      pathname: '/scanner/descrever',
      params: { date: target.date, meal: target.meal },
    });

  const granted = permission?.granted ?? false;
  const showCamera = granted && focused && !cameraFailed;
  // "Pronta" vale para uma montagem do CameraView: ao sair do foco ele é desmontado, e ao voltar
  // o disparo espera o novo onCameraReady (ajuste de estado durante a renderização).
  const [cameraShown, setCameraShown] = useState(showCamera);
  if (cameraShown !== showCamera) {
    setCameraShown(showCamera);
    setReady(false);
  }

  return (
    <View style={styles.root} testID="scanner-screen">
      {showCamera ? (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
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
          onChange={setTab}
          accessibilityLabel={t.scanner.modesLabel}
          testID="scanner-tabs"
        />
      </View>

      <View style={styles.middle}>
        {!granted || cameraFailed ? (
          <PermissionPanel
            failed={cameraFailed}
            canAskAgain={permission?.canAskAgain ?? true}
            onRequest={() => void requestPermission()}
          />
        ) : tab !== 'dish' ? (
          <Text style={[styles.notice, { backgroundColor: OVERLAY.dim }]} testID="scanner-soon">
            {t.scanner.modeSoon}
          </Text>
        ) : (
          <>
            <View style={[styles.frame, { borderColor: OVERLAY.frame }]} />
            <Text style={[styles.hint, { backgroundColor: OVERLAY.dim }]}>{t.scanner.hint}</Text>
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
        <SideButton
          icon="image-multiple-outline"
          label={t.scanner.gallery}
          hint={t.scanner.galleryHint}
          onPress={() => void pickFromGallery()}
          testID="scanner-gallery"
        />
        <Pressable
          onPress={() => void shoot()}
          disabled={!showCamera || !ready || busy || tab !== 'dish'}
          accessibilityRole="button"
          accessibilityLabel={t.scanner.shutter}
          accessibilityState={{ disabled: !showCamera || !ready || busy || tab !== 'dish' }}
          style={({ pressed }) => [
            styles.shutter,
            { opacity: !showCamera || tab !== 'dish' ? 0.4 : pressed ? 0.7 : 1 },
          ]}
          testID="scanner-shutter">
          {busy ? <ActivityIndicator color="#000000" /> : <View style={styles.shutterInner} />}
        </Pressable>
        <SideButton
          icon="text-box-outline"
          label={t.scanner.describe}
          hint={t.scanner.describeHintShort}
          onPress={describe}
          testID="scanner-describe"
        />
      </View>

      {busy ? (
        <View style={[StyleSheet.absoluteFill, styles.busy]} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={OVERLAY.text} />
          <Text style={styles.busyText}>{t.scanner.preparing}</Text>
        </View>
      ) : null}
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
  icon: 'close' | 'flash' | 'flash-off';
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
  icon: 'image-multiple-outline' | 'text-box-outline';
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
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: OVERLAY.text },
  busy: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.two,
    backgroundColor: OVERLAY.dim,
  },
  busyText: { color: OVERLAY.text, fontSize: fontSize.body },
});
