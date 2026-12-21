// src/screens/MushroomDetailScreen.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Dimensions,
  FlatList,
  Image,
  Platform,
  StyleSheet,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { globalStyles } from '../styles/globalStyles';
import { MushroomService } from '../services/MushroomService';
import { Mushroom } from '../types';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '../components/ScreenHeader';
import { theme } from '../styles/theme';

const { width: screenWidth } = Dimensions.get('window');

// ---------- Helper: clean scientific name (remove spp./sp.) ----------
function getSearchTerm(scientificName: string): string {
  const cleaned = scientificName.trim();
  if (/spp\.?$/i.test(cleaned) || /sp\.?$/i.test(cleaned)) {
    const parts = cleaned.split(/\s+/);
    if (parts.length > 0) return parts[0];
  }
  return cleaned;
}

// ---------- Fetch description from Chinese Wikipedia ----------
async function fetchChineseWikipediaDescription(mushroomName: string): Promise<string | null> {
  try {
    const searchUrl = `https://zh.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(mushroomName)}`;
    const response = await fetch(searchUrl);
    const data = await response.json();

    if (data && data.extract && !data.missing) {
      console.log(`✅ 从中文维基百科获取到描述: ${mushroomName}`);
      return data.extract.length > 800 ? data.extract.substring(0, 800) + '...' : data.extract;
    }
    return null;
  } catch (error) {
    console.log(`⚠️ 中文维基百科搜索失败 (${mushroomName}):`, error);
    return null;
  }
}

// ---------- Fetch image from iNaturalist ----------
async function fetchImageFromiNaturalist(scientificName: string): Promise<string | null> {
  const searchTerm = getSearchTerm(scientificName);
  try {
    const searchUrl = `https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(searchTerm)}&per_page=1`;
    const searchRes = await fetch(searchUrl);
    const searchJson = await searchRes.json();
    if (!searchJson.results || searchJson.results.length === 0) return null;
    const taxonId = searchJson.results[0].id;
    const taxonUrl = `https://api.inaturalist.org/v1/taxa/${taxonId}`;
    const taxonRes = await fetch(taxonUrl);
    const taxonJson = await taxonRes.json();
    const taxon = taxonJson.results?.[0];
    return taxon?.default_photo?.medium_url || null;
  } catch (error) {
    console.error(`图片获取失败 ${scientificName}:`, error);
    return null;
  }
}

// Placeholder component
const PlaceholderImageComponent = ({ size = 250 }: { size?: number }) => (
  <View style={[styles.placeholderImageContainer, { width: size, height: size, borderRadius: size / 2 }]}>
    <Text style={styles.placeholderEmoji}>🍄</Text>
    <Text style={styles.placeholderText}>Loading image...</Text>
  </View>
);

export function MushroomDetailScreen({ route, navigation }: any) {
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.language === 'en';
  const { mushrooms = [], initialIndex = 0, type } = route.params ?? {};
  const flatListRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [wikiDescriptions, setWikiDescriptions] = useState<{ [key: string]: string }>({});
  const [chineseWikiDescriptions, setChineseWikiDescriptions] = useState<{ [key: string]: string }>({});
  const [descriptionSource, setDescriptionSource] = useState<{ [key: string]: 'zhwiki' | 'enwiki' | 'local' }>({});
  const [loading, setLoading] = useState<{ [key: string]: boolean }>({});
  const [imageLoaded, setImageLoaded] = useState<{ [key: string]: boolean }>({});
  const [imageUrls, setImageUrls] = useState<{ [key: string]: string | null }>({});

  const currentMushroom = mushrooms[currentIndex];

  useEffect(() => {
    if (!currentMushroom) return;
    loadMushroomData(currentMushroom);
    preloadAdjacentImages();
  }, [currentIndex]);

  const loadMushroomData = async (mushroom: Mushroom) => {
    const chineseName = mushroom.name;

    if (!isEnglish && !chineseWikiDescriptions[mushroom.id] && !wikiDescriptions[mushroom.id]) {
      setLoading(prev => ({ ...prev, [mushroom.id]: true }));

      const zhDescription = await fetchChineseWikipediaDescription(chineseName);

      if (zhDescription) {
        setChineseWikiDescriptions(prev => ({ ...prev, [mushroom.id]: zhDescription }));
        setDescriptionSource(prev => ({ ...prev, [mushroom.id]: 'zhwiki' }));
      } else {
        const enDescription = await MushroomService.fetchWikiDescription(mushroom.scientificName);
        setWikiDescriptions(prev => ({ ...prev, [mushroom.id]: enDescription }));
        setDescriptionSource(prev => ({ ...prev, [mushroom.id]: enDescription ? 'enwiki' : 'local' }));
      }

      setLoading(prev => ({ ...prev, [mushroom.id]: false }));
    }
    else if (isEnglish && !wikiDescriptions[mushroom.id]) {
      setLoading(prev => ({ ...prev, [mushroom.id]: true }));
      const description = await MushroomService.fetchWikiDescription(mushroom.scientificName);
      setWikiDescriptions(prev => ({ ...prev, [mushroom.id]: description }));
      setDescriptionSource(prev => ({ ...prev, [mushroom.id]: description ? 'enwiki' : 'local' }));
      setLoading(prev => ({ ...prev, [mushroom.id]: false }));
    }

    if (!imageUrls[mushroom.id] && !mushroom.imageUrl) {
      const imageUrl = await fetchImageFromiNaturalist(mushroom.scientificName);
      setImageUrls(prev => ({ ...prev, [mushroom.id]: imageUrl ?? null }));
    } else if (mushroom.imageUrl && !imageUrls[mushroom.id]) {
      setImageUrls(prev => ({ ...prev, [mushroom.id]: mushroom.imageUrl ?? null }));
    }
  };

  const preloadAdjacentImages = () => {
    const indices = [currentIndex - 1, currentIndex + 1];
    for (const idx of indices) {
      if (idx >= 0 && idx < mushrooms.length) {
        const mushroom = mushrooms[idx];
        const imageUrl = imageUrls[mushroom.id] || mushroom.imageUrl;
        if (imageUrl && !imageLoaded[mushroom.id]) {
          Image.prefetch(imageUrl);
        }
      }
    }
  };

  const onScrollEnd = (event: any) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const newIndex = Math.round(offsetX / screenWidth);
    if (newIndex !== currentIndex) {
      setCurrentIndex(newIndex);
    }
  };

  const getDisplayName = (mushroom: Mushroom) => {
    if (isEnglish) {
      return mushroom.nameEn || mushroom.scientificName;
    }
    return mushroom.name;
  };

  const getDisplayToxicity = (mushroom: Mushroom) => {
    if (mushroom.type !== 'toxic') return null;

    if (isEnglish) {
      if (mushroom.toxicityEn && mushroom.toxicityEn.trim().length > 0) {
        return mushroom.toxicityEn;
      }
      if (mushroom.toxicity) {
        const toxicityMap: { [key: string]: string } = {
          '致命剧毒': 'Deadly Poisonous',
          '致命': 'Deadly',
          '剧毒': 'Highly Toxic',
          '有毒': 'Poisonous',
          '致幻有毒': 'Hallucinogenic',
        };
        return toxicityMap[mushroom.toxicity] || 'Toxic';
      }
      return 'Toxic';
    }

    if (mushroom.toxicity && mushroom.toxicity.trim().length > 0) {
      return mushroom.toxicity;
    }

    if (mushroom.toxicityEn) {
      const toxicityMap: { [key: string]: string } = {
        'Deadly': '致命',
        'Deadly Poisonous': '致命剧毒',
        'Highly Toxic': '剧毒',
        'Poisonous': '有毒',
        'Hallucinogenic': '致幻有毒',
      };
      return toxicityMap[mushroom.toxicityEn] || '有毒';
    }

    return '有毒';
  };

  const getDisplayDescription = (mushroom: Mushroom) => {
    if (!isEnglish) {
      const zhWikiDesc = chineseWikiDescriptions[mushroom.id];
      if (zhWikiDesc && zhWikiDesc.length > 0) {
        return zhWikiDesc;
      }

      if (mushroom.description && mushroom.description.length > 0) {
        return mushroom.description;
      }

      const enWikiDesc = wikiDescriptions[mushroom.id];
      if (enWikiDesc && enWikiDesc.length > 0) {
        return enWikiDesc;
      }

      return `关于${mushroom.name}的详细信息，请参考上方的维基百科链接。`;
    }

    const enWikiDesc = wikiDescriptions[mushroom.id];
    if (enWikiDesc && enWikiDesc.length > 0) {
      return enWikiDesc;
    }

    if (isEnglish && mushroom.descriptionEn) {
      return mushroom.descriptionEn;
    }

    if (isEnglish) {
      return `The ${mushroom.scientificName} is a ${mushroom.type === 'edible' ? 'edible' : 'toxic'} mushroom species. For more detailed information, please refer to the Wikipedia link above.`;
    }

    return mushroom.description || '暂无详细描述';
  };

  const getDescriptionCredit = (mushroom: Mushroom) => {
    const source = descriptionSource[mushroom.id];
    if (!isEnglish) {
      if (source === 'zhwiki') return '🔍 描述来自中文维基百科';
      if (source === 'enwiki') return '🔍 描述来自维基百科 (英文)';
      return null;
    }
    if (source === 'enwiki') return '🔍 Description from Wikipedia';
    return null;
  };

  const getWikipediaUrl = (mushroom: Mushroom) => {
    if (!isEnglish) {
      const chineseName = mushroom.name;
      return `https://zh.wikipedia.org/wiki/${chineseName}`;
    }
    return mushroom.wikiUrl;
  };

  const getWikipediaButtonText = () => {
    if (!isEnglish) {
      return '📖 在中文维基百科查看详情';
    }
    return t('mushroom.wikiLink');
  };

  const getTitle = () => {
    if (currentMushroom?.type === 'edible') return t('home.edible');
    if (currentMushroom?.type === 'toxic') return t('home.toxic');
    return t('home.nearbyMushrooms');
  };

  const renderItem = ({ item }: { item: Mushroom }) => {
    const isLoading = loading[item.id];
    const description = getDisplayDescription(item);
    const descriptionCredit = getDescriptionCredit(item);
    const imageUrl = imageUrls[item.id] || item.imageUrl;
    const isImageLoaded = imageLoaded[item.id];
    const displayName = getDisplayName(item);
    const displayToxicity = getDisplayToxicity(item);

    return (
      <ScrollView
        style={styles.pageContainer}
        showsVerticalScrollIndicator={false}
        bounces={false}>
        <View style={styles.detailCard}>
          <View style={styles.imageContainer}>
            {!isImageLoaded && (
              <View style={styles.imageLoadingContainer}>
                <ActivityIndicator size="large" color="#4caf50" />
                <Text style={styles.imageLoadingText}>{t('status.loading')}</Text>
              </View>
            )}

            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={[styles.nativeMushroomImage, !isImageLoaded && { opacity: 0 }]}
                onLoad={() => {
                  setImageLoaded(prev => ({ ...prev, [item.id]: true }));
                }}
                onError={() => {
                  console.log('图片加载失败:', item.name);
                  setImageLoaded(prev => ({ ...prev, [item.id]: true }));
                }}
                resizeMode="cover"
              />
            ) : (
              <PlaceholderImageComponent size={250} />
            )}

            {isImageLoaded && !imageUrl && (
              <PlaceholderImageComponent size={250} />
            )}
          </View>

          <Text style={styles.detailName}>{displayName}</Text>
          <Text style={styles.detailScientific}>{item.scientificName}</Text>

          {item.type === 'toxic' && displayToxicity && (
            <View style={styles.toxicityBadge}>
              <Text style={styles.toxicityBadgeText}>☠️ {displayToxicity}</Text>
            </View>
          )}

          {item.type === 'edible' && (
            <View style={styles.edibleBadge}>
              <Text style={styles.edibleBadgeText}>🍽️ {t('mushroom.edible')}</Text>
            </View>
          )}

          {isLoading ? (
            <ActivityIndicator size="large" style={styles.loader} />
          ) : (
            <View style={styles.descriptionBox}>
              <Text style={styles.descriptionTitle}>{t('mushroom.description')}</Text>
              <Text style={styles.descriptionText}>{description}</Text>
              {descriptionCredit && (
                <Text style={styles.descriptionCredit}>{descriptionCredit}</Text>
              )}
            </View>
          )}

          {(!isEnglish || item.wikiUrl) && (
            <TouchableOpacity
              style={styles.wikiButton}
              onPress={() => {
                const wikiUrl = getWikipediaUrl(item);
                if (wikiUrl) {
                  Linking.openURL(wikiUrl);
                }
              }}>
              <Text style={styles.wikiButtonText}>{getWikipediaButtonText()}</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={globalStyles.warningBox}>
          <Text style={globalStyles.warningText}>{t('home.warning')}</Text>
          <Text style={globalStyles.warningSubtext}>{t('home.warningText')}</Text>
        </View>
      </ScrollView>
    );
  };

  // Opened without mushroom data (e.g. a link with no params):
  // show a message instead of crashing on undefined mushroom fields.
  if (!currentMushroom) {
    return (
      <SafeAreaView style={globalStyles.container}>
        <ScreenHeader
          title={t('status.noData')}
          onBack={() => navigation.goBack()}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.container}>
      <ScreenHeader
        title={`${getTitle()} (${currentIndex + 1}/${mushrooms.length})`}
        onBack={() => navigation.goBack()}
      />

      <FlatList
        ref={flatListRef}
        data={mushrooms}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialIndex}
        onMomentumScrollEnd={onScrollEnd}
        getItemLayout={(_, index) => ({
          length: screenWidth,
          offset: screenWidth * index,
          index,
        })}
        windowSize={3}
        maxToRenderPerBatch={2}
        removeClippedSubviews={Platform.OS === 'android'}
      />

      <View style={styles.indicatorContainer}>
        {mushrooms.map((_: any, idx: number) => (
          <View
            key={idx}
            style={[
              styles.indicatorDot,
              idx === currentIndex && styles.indicatorDotActive,
            ]}
          />
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pageContainer: {
    width: screenWidth,
    padding: theme.spacing.lg,
  },
  detailCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    ...theme.shadow,
  },
  imageContainer: {
    alignItems: 'center',
    marginBottom: 20,
    minHeight: 250,
    position: 'relative',
  },
  nativeMushroomImage: {
    width: '100%',
    height: 250,
    borderRadius: theme.radii.lg,
  },
  imageLoadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radii.lg,
    zIndex: 1,
  },
  imageLoadingText: {
    marginTop: 10,
    color: theme.colors.textSecondary,
    fontSize: theme.typography.caption,
  },
  placeholderImageContainer: {
    width: '100%',
    height: 250,
    borderRadius: 15,
    backgroundColor: theme.colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderEmoji: {
    fontSize: 48,
  },
  placeholderText: {
    marginTop: 8,
    color: theme.colors.textTertiary,
    fontSize: theme.typography.caption,
  },
  detailName: {
    fontSize: theme.typography.display,
    fontWeight: '800',
    color: theme.colors.text,
    textAlign: 'center',
  },
  detailScientific: {
    fontSize: theme.typography.bodyLarge,
    fontStyle: 'italic',
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginTop: 5,
  },
  toxicityBadge: {
    backgroundColor: theme.colors.toxicSoft,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    marginTop: 15,
    alignSelf: 'center',
  },
  toxicityBadgeText: {
    color: theme.colors.toxic,
    fontSize: theme.typography.caption,
    fontWeight: '700',
  },
  edibleBadge: {
    backgroundColor: theme.colors.edibleSoft,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    marginTop: 15,
    alignSelf: 'center',
  },
  edibleBadgeText: {
    color: theme.colors.edible,
    fontSize: theme.typography.caption,
    fontWeight: '700',
  },
  loader: {
    marginTop: 30,
  },
  descriptionBox: {
    marginTop: theme.spacing.xl,
    paddingTop: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  descriptionTitle: {
    fontSize: theme.typography.bodyLarge,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: theme.spacing.sm,
  },
  descriptionText: {
    fontSize: theme.typography.body,
    lineHeight: 22,
    color: theme.colors.text,
  },
  descriptionCredit: {
    fontSize: theme.typography.label,
    color: theme.colors.textTertiary,
    marginTop: 8,
    fontStyle: 'italic',
  },
  wikiButton: {
    marginTop: theme.spacing.xl,
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: theme.colors.infoSoft,
    borderRadius: theme.radii.md,
    alignItems: 'center',
  },
  wikiButtonText: {
    color: theme.colors.info,
    fontSize: theme.typography.body,
    fontWeight: '700',
  },
  indicatorContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    backgroundColor: theme.colors.background,
  },
  indicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.border,
    marginHorizontal: 4,
  },
  indicatorDotActive: {
    backgroundColor: theme.colors.primary,
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});