// src/screens/HomeScreen.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, ScrollView } from 'react-native';
import * as Location from 'expo-location';
import { useTranslation } from 'react-i18next';
import { globalStyles } from '../styles/globalStyles';
import { MushroomService } from '../services/MushroomService';
import { Mushroom } from '../types';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../styles/theme';

export default function HomeScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const currentLanguage = i18n.language;
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [locationName, setLocationName] = useState<string>(t('home.fetchingLocation'));
  const [nearbyMushrooms, setNearbyMushrooms] = useState<Mushroom[]>([]);
  const [nearbyEdible, setNearbyEdible] = useState<Mushroom[]>([]);
  const [nearbyToxic, setNearbyToxic] = useState<Mushroom[]>([]);

  useEffect(() => {
    getLocationAndLoadMushrooms();
  }, []);

  const getLocationAndLoadMushrooms = async () => {
    setLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationName(t('home.locationDenied'));
        setLoading(false);
        return;
      }

      const loc = await Location.getCurrentPositionAsync({});
      setLocation({ lat: loc.coords.latitude, lon: loc.coords.longitude });

      try {
        const geocode = await Location.reverseGeocodeAsync({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
        if (geocode.length > 0) {
          setLocationName(`${geocode[0].city || geocode[0].region || t('home.location')}`);
        }
      } catch {
        // Android's Geocoder can return an address with no country code,
        // which makes reverseGeocodeAsync throw. Position itself is fine,
        // so just keep the generic label and carry on.
        setLocationName(t('home.location'));
      }

      const nearby = await MushroomService.getNearbyMushrooms(loc.coords.latitude, loc.coords.longitude);
      setNearbyMushrooms(nearby);

      const edible = nearby.filter(m => m.type === 'edible');
      const toxic = nearby.filter(m => m.type === 'toxic');
      setNearbyEdible(edible);
      setNearbyToxic(toxic);

    } catch (error) {
      console.error('获取位置失败:', error);
      setLocationName(t('home.unableToGetLocation'));
    } finally {
      setLoading(false);
    }
  };

  const handleViewNearbyMushrooms = () => {
    if (nearbyMushrooms.length === 0) {
      Alert.alert(t('home.noMushroomsFound'), '');
      return;
    }
    navigation.navigate('MushroomList', {
      mushrooms: nearbyMushrooms,
      type: 'nearby',
    });
  };

  const handleViewEdibleMushrooms = () => {
    if (nearbyEdible.length === 0) {
      Alert.alert(t('home.noEdibleFound'), '');
      return;
    }
    navigation.navigate('MushroomList', {
      mushrooms: nearbyEdible,
      type: 'edible',
    });
  };

  const handleViewToxicMushrooms = () => {
    if (nearbyToxic.length === 0) {
      Alert.alert(t('home.noToxicFound'), '');
      return;
    }
    navigation.navigate('MushroomList', {
      mushrooms: nearbyToxic,
      type: 'toxic',
    });
  };

  return (
    <SafeAreaView style={globalStyles.container}>
      <ScrollView
        style={styles.menuScroll}
        contentContainerStyle={styles.menuContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.appTitle}>{t('app.name')}</Text>
            <Text style={styles.headerSubtitle}>
              {currentLanguage === 'zh' ? '发现、识别并记录蘑菇' : 'Discover, identify, and remember'}
            </Text>
          </View>
          <LanguageSwitcher />
        </View>

        <View style={styles.locationCard}>
          <View style={styles.locationIconChip}>
            <Text style={styles.locationIcon}>📍</Text>
          </View>
          <View style={styles.locationInfo}>
            <Text style={styles.locationLabel}>{t('home.location')}</Text>
            <Text style={styles.locationName} numberOfLines={1}>{locationName}</Text>
            {nearbyMushrooms.length > 0 && (
              <Text style={styles.nearbyCount}>
                {t('home.mushroomsFound', { count: nearbyMushrooms.length })}
              </Text>
            )}
          </View>
          <TouchableOpacity
            onPress={getLocationAndLoadMushrooms}
            style={styles.refreshButton}
            accessibilityRole="button"
            accessibilityLabel={currentLanguage === 'zh' ? '刷新位置和附近蘑菇' : 'Refresh location and nearby mushrooms'}>
            {loading
              ? <ActivityIndicator size="small" color={theme.colors.primary} />
              : <Text style={styles.refreshIcon}>↻</Text>}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.cameraCard}
          onPress={() => navigation.navigate('Camera')}
          accessibilityRole="button"
          accessibilityLabel={t('home.camera')}>
          <View style={styles.primaryChip}>
            <Text style={styles.cameraIcon}>📷</Text>
          </View>
          <View style={styles.menuInfo}>
            <Text style={styles.cameraTitle}>{t('home.camera')}</Text>
            <Text style={styles.cameraDesc}>
              {currentLanguage === 'zh' ? '拍照或选择图片进行 AI 识别' : 'Take or upload a photo for AI identification'}
            </Text>
          </View>
          <Text style={styles.primaryChevron}>›</Text>
        </TouchableOpacity>

        {/* ---- Secondary actions: browse the mushrooms found nearby ---- */}
        <View style={styles.browseCard}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={handleViewEdibleMushrooms}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel={t('home.edible')}>
            <View style={[styles.rowChip, styles.edibleChip]}>
              <Text style={styles.menuIcon}>🍽️</Text>
            </View>
            <View style={styles.menuInfo}>
              <Text style={styles.menuTitle}>{t('home.edible')}</Text>
              <Text style={styles.menuDesc}>
                {nearbyEdible.length > 0
                  ? t('home.mushroomsFound', { count: nearbyEdible.length })
                  : t('home.noEdibleFound')}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.rowDivider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={handleViewToxicMushrooms}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel={t('home.toxic')}>
            <View style={[styles.rowChip, styles.toxicChip]}>
              <Text style={styles.menuIcon}>☠️</Text>
            </View>
            <View style={styles.menuInfo}>
              <Text style={styles.menuTitle}>{t('home.toxic')}</Text>
              <Text style={styles.menuDesc}>
                {nearbyToxic.length > 0
                  ? t('home.mushroomsFound', { count: nearbyToxic.length })
                  : t('home.noToxicFound')}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => navigation.navigate('History')}
          accessibilityRole="button"
          accessibilityLabel={currentLanguage === 'zh' ? '发现历史' : 'Finding History'}>
          <View style={[styles.rowChip, styles.historyChip]}>
            <Text style={styles.menuIcon}>🗺️</Text>
          </View>
          <View style={styles.menuInfo}>
            <Text style={styles.menuTitle}>
              {currentLanguage === 'zh' ? '发现历史' : 'Finding History'}
            </Text>
            <Text style={styles.menuDesc}>
              {currentLanguage === 'zh' ? '查看保存的位置和发现' : 'View saved locations and finds'}
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>

        {/* ---- Secondary action: search the catalogue by name ---- */}
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => navigation.navigate('Search')}
          accessibilityRole="button"
          accessibilityLabel={t('home.search')}>
          <View style={[styles.rowChip, styles.searchChip]}>
            <Text style={styles.menuIcon}>🔍</Text>
          </View>
          <View style={styles.menuInfo}>
            <Text style={styles.menuTitle}>{t('home.search')}</Text>
            <Text style={styles.menuDesc}>
              {currentLanguage === 'zh' ? '按名称搜索' : 'Search by name'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* ---- Safety notice ---- */}
        <View style={[globalStyles.warningBox, styles.warningCard]}>
          <Text style={[globalStyles.warningText, styles.warningTitle]}>{t('home.warning')}</Text>
          <Text style={[globalStyles.warningSubtext, styles.warningBody]}>
            {t('home.warningText')}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Layout scale: 4 / 8 / 12 / 16 / 24 — screen gutter 16
// Type scale:   24 title | 16 section header | 15 body (hierarchy by weight + colour)
const styles = {
  menuScroll: { flex: 1 },
  menuContent: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    minHeight: 64,
    marginBottom: theme.spacing.lg,
  },
  headerCopy: { flex: 1, paddingRight: theme.spacing.md },
  appTitle: {
    fontSize: theme.typography.display,
    lineHeight: 34,
    fontWeight: '800' as const,
    color: theme.colors.text,
  },
  headerSubtitle: {
    marginTop: theme.spacing.xs,
    fontSize: theme.typography.body,
    color: theme.colors.textSecondary,
  },
  locationCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    ...theme.shadow,
  },
  locationIconChip: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceMuted,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: theme.spacing.md,
  },
  locationIcon: { fontSize: 22 },
  locationInfo: { flex: 1 },
  locationLabel: {
    fontSize: theme.typography.caption,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing.xs,
  },
  locationName: {
    fontSize: theme.typography.bodyLarge,
    fontWeight: '700' as const,
    color: theme.colors.text,
  },
  nearbyCount: {
    fontSize: theme.typography.caption,
    color: theme.colors.primary,
    marginTop: theme.spacing.sm,
  },
  refreshButton: {
    width: theme.touchTarget,
    height: theme.touchTarget,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surfaceMuted,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginLeft: theme.spacing.sm,
  },
  refreshIcon: {
    fontSize: 24,
    color: theme.colors.primary,
  },
  cameraCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    minHeight: 88,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    ...theme.shadow,
  },
  primaryChip: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: theme.spacing.md,
  },
  cameraIcon: { fontSize: 25 },
  cameraTitle: {
    fontSize: theme.typography.heading,
    fontWeight: '800' as const,
    color: '#FFFFFF',
  },
  cameraDesc: {
    marginTop: theme.spacing.xs,
    fontSize: theme.typography.caption,
    lineHeight: 18,
    color: '#EAF6EF',
  },
  primaryChevron: {
    marginLeft: theme.spacing.sm,
    fontSize: 32,
    lineHeight: 32,
    color: '#FFFFFF',
  },
  browseCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    marginBottom: theme.spacing.lg,
    overflow: 'hidden' as const,
    ...theme.shadow,
  },
  menuRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    minHeight: 68,
    padding: theme.spacing.lg,
  },
  rowDivider: {
    height: 1,
    marginHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.divider,
  },
  rowChip: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.md,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: theme.spacing.md,
  },
  edibleChip: { backgroundColor: theme.colors.edibleSoft },
  toxicChip: { backgroundColor: theme.colors.toxicSoft },
  searchChip: { backgroundColor: theme.colors.surfaceMuted },
  historyChip: { backgroundColor: theme.colors.surfaceMuted },
  menuIcon: { fontSize: 21 },
  menuInfo: { flex: 1 },
  menuTitle: {
    fontSize: theme.typography.bodyLarge,
    fontWeight: '700' as const,
    color: theme.colors.text,
  },
  menuDesc: {
    marginTop: theme.spacing.xs,
    fontSize: theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  menuButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    minHeight: 68,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    ...theme.shadow,
  },
  chevron: {
    marginLeft: theme.spacing.sm,
    fontSize: 28,
    lineHeight: 28,
    color: theme.colors.textTertiary,
  },
  warningCard: {
    margin: 0,
    padding: theme.spacing.lg,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.warningSoft,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.warning,
  },
  warningTitle: {
    fontSize: theme.typography.bodyLarge,
    color: theme.colors.warning,
  },
  warningBody: {
    fontSize: theme.typography.caption,
    lineHeight: 20,
  },
};