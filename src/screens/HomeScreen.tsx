// src/screens/HomeScreen.tsx
import React, { useState, useEffect } from 'react';
import { ImageBackground, View, Text, TouchableOpacity, ActivityIndicator, Alert, ScrollView, Dimensions } from 'react-native';
import * as Location from 'expo-location';
import { useTranslation } from 'react-i18next';
import { globalStyles } from '../styles/globalStyles';
import { MushroomService } from '../services/MushroomService';
import { Mushroom } from '../types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../styles/theme';

// GTA-style header banner. header.jpg is 2048x682 (ratio 3:1).
// Full-bleed header behind status bar, height = screen width / 3.
// Bottom corners rounded, top corners square against screen edge.
const HEADER_IMAGE_WIDTH = 2048;
const HEADER_IMAGE_HEIGHT = 682;
const HEADER_HEIGHT = Math.round(Dimensions.get('window').width / 3);

export default function HomeScreen({ navigation }: any) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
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
    <View style={globalStyles.container}>
      <ScrollView
        style={styles.menuScroll}
        contentContainerStyle={styles.menuContent}
        showsVerticalScrollIndicator={false}>
        {/* ---- GTA-style header banner (full-bleed, header.jpg) ---- */}
        <ImageBackground
          source={require('../../assets/images/header.jpg')}
          style={styles.header}
          resizeMode="cover">
          <View style={[styles.headerOverlay, { paddingTop: insets.top + 12 }]}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Settings')}
              style={styles.infoPill}
              accessibilityRole="button"
              accessibilityLabel={t('home.about')}>
              <Text style={styles.infoGlyph}>i</Text>
            </TouchableOpacity>
          </View>
        </ImageBackground>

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
            accessibilityLabel={t('home.refresh')}>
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
              {t('home.cameraDescription')}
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
          accessibilityLabel={t('home.historyTitle')}>
          <View style={[styles.rowChip, styles.historyChip]}>
            <Text style={styles.menuIcon}>🗺️</Text>
          </View>
          <View style={styles.menuInfo}>
            <Text style={styles.menuTitle}>
              {t('home.historyTitle')}
            </Text>
            <Text style={styles.menuDesc}>
              {t('home.historyDescription')}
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
              {t('home.searchDescription')}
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
    </View>
  );
}

// Layout scale: 4 / 8 / 12 / 16 / 24 — screen gutter 16
// Type scale:   24 title | 16 section header | 15 body (hierarchy by weight + colour)
const styles = {
  menuScroll: { flex: 1 },
  menuContent: {
    paddingBottom: theme.spacing.xxl,
  },
  // Full-bleed header behind status bar. Height = screen width / 3.
  // Top corners square (bleeds to screen edge), bottom corners rounded 24.
  header: {
    backgroundColor: '#C6D7BC', // sampled from image edge (light sage green)
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    height: HEADER_HEIGHT,
    overflow: 'hidden' as const,
    width: '100%' as const,
    marginBottom: theme.spacing.lg,
  },
  headerOverlay: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    alignItems: 'flex-start' as const,
    paddingHorizontal: theme.spacing.lg,
  },
  // Light pill + dark glyph: readable on the light sage image. Plain Text
  // serif italic "i" — no icon font is loaded, so a glyph would be a box.
  infoPill: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  infoGlyph: {
    fontFamily: 'serif',
    fontStyle: 'italic' as const,
    fontSize: 18,
    fontWeight: '600' as const,
    color: '#0B2A4A',
    lineHeight: 18,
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
    fontWeight: '500' as const,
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
    fontWeight: '600' as const,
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
    fontWeight: '500' as const,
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