import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Activity,
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clipboard,
  Code2,
  Cpu,
  Database,
  DownloadCloud,
  FileJson,
  GitBranch,
  Heart,
  Layers,
  Server,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { platform } from '../services/platform';
import { getCachedStores, loadStoreCache } from '../services/storageService';

interface DocsGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PYTHON_SCRAPER_CODE = `from google import genai
import requests
from bs4 import BeautifulSoup

client = genai.Client(api_key="YOUR_API_KEY")

def scrape_with_gemini(url):
    headers = {"User-Agent": "Mozilla/5.0"}
    response = requests.get(url, headers=headers)
    soup = BeautifulSoup(response.text, "html.parser")
    for tag in soup(["script", "style", "meta", "noscript"]):
        tag.decompose()
    clean_text = soup.get_text(separator="\\n", strip=True)

    prompt = f"""
    Extract active retail specials into strict JSON matching StoreCache:
    {{ "products": [{{ "id", "name", "brand", "price", "specialPrice", "discountLabel", "unit", "category" }}] }}
    TEXT: {clean_text[:28000]}
    """
    result = client.models.generate_content(
        model="gemini-4-hydrogen",
        contents=prompt,
    )
    return result.text.strip()`;

const YAML_GITHUB_CODE = `name: Daily Catalog Sync
on:
  schedule:
    - cron: '0 4 * * *'
  workflow_dispatch:

jobs:
  scrape-and-commit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: '3.11'
      - run: pip install google-genai requests beautifulsoup4
      - env:
          GEMINI_API_KEY: \${{ secrets.GEMINI_API_KEY }}
        run: python scraper.py`;

export const DocsGuideModal: React.FC<DocsGuideModalProps> = ({ isOpen, onClose }) => {
  const insets = useSafeAreaInsets();
  const [activeMainTab, setActiveMainTab] = useState<'spec' | 'scraper' | 'exporter'>('spec');
  const [activeSpecSubTab, setActiveSpecSubTab] = useState<'overview' | 'sdlc' | 'schemas'>('overview');
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  const [cachedStores, setCachedStores] = useState<
    { name: string; location: string; lastSynced: string }[]
  >([]);
  const [selectedStoreKey, setSelectedStoreKey] = useState<string>('');
  const [exportMessage, setExportMessage] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      getCachedStores().then((stores) => {
        setCachedStores(stores);
        if (stores.length > 0) {
          setSelectedStoreKey(`${stores[0].name} | ${stores[0].location}`);
        } else {
          setSelectedStoreKey('');
        }
      });
      setExportMessage(null);
    }
  }, [isOpen]);

  const handleCopy = async (text: string, id: string) => {
    await platform.copyText(text);
    setCopiedSection(id);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const handleExportFile = async () => {
    if (!selectedStoreKey) {
      setExportMessage({
        text: 'Please download at least one offline store catalog first.',
        isError: true,
      });
      return;
    }

    const [name, location] = selectedStoreKey.split(' | ').map((s) => s.trim());
    const storeData = await loadStoreCache(name, location);
    if (!storeData) {
      setExportMessage({
        text: 'Could not retrieve offline data for the selected store.',
        isError: true,
      });
      return;
    }

    try {
      const jsonString = JSON.stringify(storeData, null, 2);
      const fileName = `${name.toLowerCase().replace(/\s+/g, '_')}_offline_catalog.json`;
      const resultText = await platform.exportJsonFile(fileName, jsonString);
      setExportMessage({
        text: `${resultText} (${name})`,
        isError: false,
      });
      setTimeout(() => setExportMessage(null), 4000);
    } catch (e: any) {
      setExportMessage({
        text: e?.message || 'Failed to export store catalog.',
        isError: true,
      });
    }
  };

  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        style={[
          styles.container,
          { paddingTop: Math.max(insets.top, 8), paddingBottom: insets.bottom },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.headerIcon}>
              <BookOpen size={20} color="#FFFFFF" />
            </View>
            <View style={styles.headerTitles}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                Technical Spec &amp; AI Scraper Hub
              </Text>
              <Text style={styles.headerSub}>System Documentation Centre</Text>
            </View>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <X size={20} color="#CBD5E1" />
          </Pressable>
        </View>

        <View style={styles.mainTabsBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.mainTabsScroll}
          >
            {[
              { id: 'spec' as const, label: 'System Spec', icon: Layers },
              { id: 'scraper' as const, label: 'AI Scraper Guide', icon: Cpu },
              { id: 'exporter' as const, label: 'Data Export', icon: DownloadCloud },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeMainTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveMainTab(tab.id)}
                  style={[styles.mainTab, isActive && styles.mainTabActive]}
                >
                  <Icon size={14} color={isActive ? '#FFFFFF' : '#94A3B8'} />
                  <Text
                    style={[
                      styles.mainTabText,
                      isActive && styles.mainTabTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {activeMainTab === 'spec' && (
          <View style={styles.subTabsBar}>
            {[
              { id: 'overview' as const, label: 'Overview', icon: Activity },
              { id: 'sdlc' as const, label: 'Agile SDLC', icon: Calendar },
              { id: 'schemas' as const, label: 'Schemas & API', icon: Database },
            ].map((sub) => {
              const Icon = sub.icon;
              const isActive = activeSpecSubTab === sub.id;
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => setActiveSpecSubTab(sub.id)}
                  style={[styles.subTab, isActive && styles.subTabActive]}
                >
                  <Icon
                    size={13}
                    color={isActive ? COLORS.primary : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.subTabText,
                      isActive && styles.subTabTextActive,
                    ]}
                  >
                    {sub.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
          {activeMainTab === 'spec' && activeSpecSubTab === 'overview' && (
            <View style={styles.sectionStack}>
              <Text style={styles.h3}>1. Executive Overview &amp; Architecture</Text>
              <Text style={styles.paragraph}>
                ShopMate is an offline-first smart shopping portal for Android and web, pre-fetching complete supermarket catalogs, tracking live budgets, and running local natural-language matching without active data usage.
              </Text>

              <View style={styles.infoCard}>
                <Text style={styles.cardKicker}>Architecture</Text>
                <View style={styles.cardTitleRow}>
                  <Server size={15} color={COLORS.textPrimary} />
                  <Text style={styles.cardTitle}>Dynamic Fallback Engine</Text>
                </View>
                <Text style={styles.cardBody}>
                  Routes online prompts through the Express AI server and switches automatically to the on-device fuzzy NLP catalog engine whenever Android reports offline status.
                </Text>
              </View>

              <View style={styles.infoCard}>
                <Text style={styles.cardKicker}>Data Layer</Text>
                <View style={styles.cardTitleRow}>
                  <Database size={15} color={COLORS.textPrimary} />
                  <Text style={styles.cardTitle}>AsyncStorage &amp; Native File Share</Text>
                </View>
                <Text style={styles.cardBody}>
                  Persists active lists, historical runs, and compressed offline store catalogs asynchronously with Expo FileSystem and Android native sharing.
                </Text>
              </View>

              <View style={styles.matrixCard}>
                <View style={styles.cardTitleRow}>
                  <ShieldCheck size={16} color={COLORS.primary} />
                  <Text style={styles.cardTitle}>Core Capabilities Matrix</Text>
                </View>
                {[
                  ['Offline Store Catalog', 'Download, update, and search items with zero network.'],
                  ['Native GPS Discovery', 'Requests Android location permissions for nearby stores.'],
                  ['Budget Threshold Alerts', 'Tracks 80% warning and 95%+ exceeded limits live.'],
                  ['Native JSON Export', 'Shares offline store catalogs via Android Share Sheet.'],
                ].map(([title, desc]) => (
                  <View key={title} style={styles.matrixRow}>
                    <CheckCircle2 size={15} color={COLORS.emeraldDark} />
                    <View style={styles.matrixText}>
                      <Text style={styles.matrixTitle}>{title}</Text>
                      <Text style={styles.matrixDesc}>{desc}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {activeMainTab === 'spec' && activeSpecSubTab === 'sdlc' && (
            <View style={styles.sectionStack}>
              <Text style={styles.h3}>2. Software Development Life Cycle</Text>
              <Text style={styles.paragraph}>
                Following an Agile (Scrum) workflow supports rapid iteration on store matching, offline compression, and Android field testing.
              </Text>

              {[
                ['Phase 2.1', 'Planning & Risk Management', 'Assessed local storage quotas, offline resilience, and Android permission boundaries.'],
                ['Phase 2.2 & 2.3', 'Requirements & Architecture', 'Modeled Express AI proxy routes alongside deterministic offline fallback parsing.'],
                ['Phase 2.4 & 2.5', 'Development & Pipeline Testing', 'Validated cross-platform Expo storage, GPS hooks, and zero-network scenarios.'],
                ['Phase 2.6', 'Deployment & Sync', 'Maintained reproducible Android builds with automated catalog synchronization.'],
              ].map(([badge, title, desc]) => (
                <View key={badge} style={styles.infoCard}>
                  <Text style={styles.cardKicker}>{badge}</Text>
                  <Text style={styles.cardTitle}>{title}</Text>
                  <Text style={styles.cardBody}>{desc}</Text>
                </View>
              ))}
            </View>
          )}

          {activeMainTab === 'spec' && activeSpecSubTab === 'schemas' && (
            <View style={styles.sectionStack}>
              <Text style={styles.h3}>3. Conceptual Data Schemas &amp; API</Text>

              <View style={styles.codeHeader}>
                <View style={styles.cardTitleRow}>
                  <Code2 size={14} color={COLORS.primary} />
                  <Text style={styles.codeLabel}>StoreCache Schema</Text>
                </View>
                <Pressable
                  onPress={() =>
                    handleCopy(
                      'interface StoreCache {\n  storeName: string;\n  location: string;\n  lastSynced: string;\n  products: ProductCatalogItem[];\n}',
                      'storeSchema'
                    )
                  }
                  style={styles.copyBtn}
                >
                  {copiedSection === 'storeSchema' ? (
                    <Check size={12} color={COLORS.emeraldDark} />
                  ) : (
                    <Clipboard size={12} color={COLORS.textSecondary} />
                  )}
                  <Text style={styles.copyBtnText}>
                    {copiedSection === 'storeSchema' ? 'Copied' : 'Copy'}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.codeBlock}>
                <Text style={styles.codeText}>
                  {`interface StoreCache {\n  storeName: string;\n  location: string;\n  lastSynced: string;\n  products: ProductCatalogItem[];\n}`}
                </Text>
              </View>

              <Text style={styles.h4}>Server AI Endpoints</Text>
              {[
                ['POST', '/api/stores/search', 'Nearby store lookup via GPS + search'],
                ['POST', '/api/stores/catalog', 'Generate structured store catalog'],
                ['POST', '/api/shopping-list/process', 'NLP shopping list & budget updates'],
                ['POST', '/api/shopping-list/reconcile', 'Sync offline prices to live rates'],
              ].map(([method, path, desc]) => (
                <View key={path} style={styles.endpointRow}>
                  <View style={styles.methodChip}>
                    <Text style={styles.methodText}>{method}</Text>
                  </View>
                  <View style={styles.endpointTextCol}>
                    <Text style={styles.endpointPath}>{path}</Text>
                    <Text style={styles.endpointDesc}>{desc}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {activeMainTab === 'scraper' && (
            <View style={styles.sectionStack}>
              <Text style={styles.h3}>AI-Powered Catalog Scraper Guide</Text>
              <Text style={styles.paragraph}>
                Collect retail specials cleanly by stripping page markup and letting Gemini structure active prices into offline StoreCache JSON.
              </Text>

              <View style={styles.codeHeader}>
                <View style={styles.cardTitleRow}>
                  <Terminal size={14} color={COLORS.textMuted} />
                  <Text style={styles.codeLabel}>Python Scraper Script</Text>
                </View>
                <Pressable
                  onPress={() => handleCopy(PYTHON_SCRAPER_CODE, 'pyScraper')}
                  style={styles.copyBtn}
                >
                  {copiedSection === 'pyScraper' ? (
                    <Check size={12} color={COLORS.emeraldDark} />
                  ) : (
                    <Clipboard size={12} color={COLORS.textSecondary} />
                  )}
                  <Text style={styles.copyBtnText}>
                    {copiedSection === 'pyScraper' ? 'Copied' : 'Copy'}
                  </Text>
                </Pressable>
              </View>
              <ScrollView horizontal style={styles.codeBlock}>
                <Text style={styles.codeText}>{PYTHON_SCRAPER_CODE}</Text>
              </ScrollView>

              <View style={styles.codeHeader}>
                <View style={styles.cardTitleRow}>
                  <GitBranch size={14} color={COLORS.textMuted} />
                  <Text style={styles.codeLabel}>Scheduled Sync Workflow</Text>
                </View>
                <Pressable
                  onPress={() => handleCopy(YAML_GITHUB_CODE, 'yamlSync')}
                  style={styles.copyBtn}
                >
                  {copiedSection === 'yamlSync' ? (
                    <Check size={12} color={COLORS.emeraldDark} />
                  ) : (
                    <Clipboard size={12} color={COLORS.textSecondary} />
                  )}
                  <Text style={styles.copyBtnText}>
                    {copiedSection === 'yamlSync' ? 'Copied' : 'Copy'}
                  </Text>
                </Pressable>
              </View>
              <ScrollView horizontal style={styles.codeBlock}>
                <Text style={styles.codeText}>{YAML_GITHUB_CODE}</Text>
              </ScrollView>
            </View>
          )}

          {activeMainTab === 'exporter' && (
            <View style={styles.sectionStack}>
              <Text style={styles.h3}>4. Store Catalog Exporter</Text>
              <Text style={styles.paragraph}>
                Select any downloaded store catalog below to export its structured JSON and compressed offline brand assets via the Android Share Sheet.
              </Text>

              {exportMessage && (
                <View
                  style={[
                    styles.exportAlert,
                    exportMessage.isError
                      ? styles.exportAlertError
                      : styles.exportAlertOk,
                  ]}
                >
                  {exportMessage.isError ? (
                    <AlertCircle size={16} color={COLORS.rose} />
                  ) : (
                    <Check size={16} color={COLORS.emeraldDark} />
                  )}
                  <Text
                    style={[
                      styles.exportAlertText,
                      {
                        color: exportMessage.isError
                          ? COLORS.roseDark
                          : COLORS.emeraldDark,
                      },
                    ]}
                  >
                    {exportMessage.text}
                  </Text>
                </View>
              )}

              <View style={styles.infoCard}>
                <Text style={styles.cardKicker}>Select Cached Store</Text>
                {cachedStores.length === 0 ? (
                  <Text style={styles.emptyExportText}>
                    No offline stores cached yet. Download a store catalog first.
                  </Text>
                ) : (
                  <View style={styles.storeSelectList}>
                    {cachedStores.map((s) => {
                      const val = `${s.name} | ${s.location}`;
                      const isSelected = selectedStoreKey === val;
                      return (
                        <Pressable
                          key={val}
                          onPress={() => setSelectedStoreKey(val)}
                          style={[
                            styles.storeOption,
                            isSelected && styles.storeOptionActive,
                          ]}
                        >
                          <View style={styles.storeOptionText}>
                            <Text style={styles.storeOptionName}>{s.name}</Text>
                            <Text style={styles.storeOptionLoc}>{s.location}</Text>
                          </View>
                          {isSelected && <Check size={16} color={COLORS.primary} />}
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                <Pressable
                  onPress={handleExportFile}
                  disabled={cachedStores.length === 0}
                  style={({ pressed }) => [
                    styles.exportBtn,
                    cachedStores.length === 0 && styles.exportBtnDisabled,
                    pressed && cachedStores.length > 0 && styles.pressed,
                  ]}
                >
                  <FileJson
                    size={16}
                    color={cachedStores.length === 0 ? COLORS.textLight : '#FFFFFF'}
                  />
                  <Text
                    style={[
                      styles.exportBtnText,
                      cachedStores.length === 0 && { color: COLORS.textLight },
                    ]}
                  >
                    Export Store JSON
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Text style={styles.footerText}>ShopMate Documentation</Text>
          <View style={styles.footerLove}>
            <Text style={styles.footerText}>Built for</Text>
            <Heart size={11} color={COLORS.rose} />
            <Text style={styles.footerText}>SA Shoppers</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.darkHeader,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerIcon: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  headerTitles: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSub: {
    fontSize: 10,
    fontWeight: '800',
    color: '#A5B4FC',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  mainTabsBar: {
    backgroundColor: COLORS.darkBg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.darkBorder,
  },
  mainTabsScroll: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  mainTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  mainTabActive: {
    backgroundColor: COLORS.primary,
  },
  mainTabText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: '#94A3B8',
  },
  mainTabTextActive: {
    color: '#FFFFFF',
  },
  subTabsBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  subTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.background,
  },
  subTabActive: {
    backgroundColor: COLORS.primaryTint,
  },
  subTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  subTabTextActive: {
    color: COLORS.primaryDark,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    padding: 18,
    paddingBottom: 36,
  },
  sectionStack: {
    gap: 14,
  },
  h3: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  h4: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 6,
  },
  paragraph: {
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 20,
  },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  cardKicker: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cardBody: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  matrixCard: {
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  matrixRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  matrixText: {
    flex: 1,
  },
  matrixTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  matrixDesc: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  copyBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  codeBlock: {
    backgroundColor: COLORS.darkBg,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.darkBorder,
  },
  codeText: {
    color: '#CBD5E1',
    fontSize: 11,
    lineHeight: 17,
    fontFamily: 'monospace',
  },
  endpointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
  },
  methodChip: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  methodText: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  endpointTextCol: {
    flex: 1,
  },
  endpointPath: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  endpointDesc: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  exportAlert: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exportAlertOk: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
  },
  exportAlertError: {
    backgroundColor: COLORS.roseBg,
    borderColor: COLORS.roseBorder,
  },
  exportAlertText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
  },
  emptyExportText: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginVertical: 8,
  },
  storeSelectList: {
    gap: 8,
    marginTop: 6,
    marginBottom: 10,
  },
  storeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  storeOptionActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryTint,
  },
  storeOptionText: {
    flex: 1,
  },
  storeOptionName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  storeOptionLoc: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  exportBtn: {
    minHeight: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  exportBtnDisabled: {
    backgroundColor: COLORS.surfaceMuted,
  },
  exportBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  footer: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLove: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  footerText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  pressed: {
    opacity: 0.75,
  },
});
