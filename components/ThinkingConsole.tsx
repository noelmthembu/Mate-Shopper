import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronUp, Cpu, Terminal } from 'lucide-react-native';
import { COLORS } from '../constants/theme';

interface ThinkingConsoleProps {
  thoughtSteps?: string[];
  isOnline: boolean;
}

const getStepColor = (step: string): string => {
  if (step.includes('[Service Started]') || step.includes('[Connected]')) return '#4ADE80';
  if (step.includes('[NLP Tokenizer]')) return '#60A5FA';
  if (step.includes('[Interpreter]')) return '#A5B4FC';
  if (step.includes('[Offline Search]') || step.includes('[Registry Lookups]')) return '#D8B4FE';
  if (step.includes('[Optimizer]') || step.includes('[Specials Finder]')) return '#FBBF24';
  if (step.includes('[Calculations]')) return '#34D399';
  if (step.includes('[Environment]')) return '#94A3B8';
  return '#CBD5E1';
};

export const ThinkingConsole: React.FC<ThinkingConsoleProps> = ({ thoughtSteps, isOnline }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  useEffect(() => {
    if (thoughtSteps && thoughtSteps.length > 0) {
      setIsExpanded(true);
    }
  }, [thoughtSteps]);

  if (!thoughtSteps || thoughtSteps.length === 0) return null;

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setIsExpanded((prev) => !prev)}
        style={styles.header}
      >
        <View style={styles.headerLeft}>
          <View style={styles.iconBox}>
            <Cpu size={16} color="#818CF8" />
          </View>
          <View style={styles.titleCol}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>ShopMate Engine Console</Text>
              <View
                style={[
                  styles.statusBadge,
                  isOnline ? styles.statusOnline : styles.statusOffline,
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isOnline ? '#4ADE80' : '#FBBF24' },
                  ]}
                />
                <Text
                  style={[
                    styles.statusText,
                    { color: isOnline ? '#4ADE80' : '#FBBF24' },
                  ]}
                >
                  {isOnline ? 'ONLINE AI' : 'LOCAL ENGINE'}
                </Text>
              </View>
            </View>
            <Text style={styles.subtitle} numberOfLines={1}>
              Natural-language rule execution & catalog index lookups
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Terminal size={14} color="#94A3B8" />
          {isExpanded ? (
            <ChevronUp size={16} color="#94A3B8" />
          ) : (
            <ChevronDown size={16} color="#94A3B8" />
          )}
        </View>
      </Pressable>

      {isExpanded && (
        <ScrollView
          style={styles.logScroll}
          nestedScrollEnabled
          contentContainerStyle={styles.logContent}
        >
          {thoughtSteps.map((step, idx) => (
            <View key={idx} style={styles.logLine}>
              <Text style={styles.promptArrow}>&gt;</Text>
              <Text style={[styles.logText, { color: getStepColor(step) }]}>
                {step}
              </Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.darkBg,
    borderWidth: 1,
    borderColor: COLORS.darkBorder,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.darkHeader,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.darkBorder,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  iconBox: {
    padding: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(99, 102, 241, 0.14)',
  },
  titleCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusOnline: {
    backgroundColor: 'rgba(34, 197, 94, 0.14)',
  },
  statusOffline: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  subtitle: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logScroll: {
    maxHeight: 210,
  },
  logContent: {
    padding: 14,
    gap: 8,
  },
  logLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingLeft: 6,
  },
  promptArrow: {
    color: '#6366F1',
    fontSize: 11,
    fontWeight: '700',
  },
  logText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: 'monospace',
  },
});
