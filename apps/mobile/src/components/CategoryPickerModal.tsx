import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, SectionList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, fontSize, radius, spacing } from '../theme';
import type { Category } from '../types';
import { buildCategoryTree, categoryLabel, isAssignable, searchCategories, type CategoryMatch } from '../lib/categoryTree';

const RECENT_KEY = 'buildtrack:recentCategoryIds';
const RECENT_LIMIT = 5;

type Props = {
  visible: boolean;
  categories: Category[];
  selectedId?: string;
  onSelect: (categoryId: string) => void;
  onClose: () => void;
  onManageCategories?: () => void;
};

type Section = { title: string; data: CategoryMatch[] };

const CategoryPickerModal = ({ visible, categories, selectedId, onSelect, onClose, onManageCategories }: Props) => {
  const [query, setQuery] = useState('');
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    if (!visible) return;
    setQuery('');
    AsyncStorage.getItem(RECENT_KEY)
      .then((raw) => setRecentIds(raw ? (JSON.parse(raw) as string[]) : []))
      .catch(() => setRecentIds([]));
  }, [visible]);

  const sections: Section[] = useMemo(() => {
    if (query.trim()) return [{ title: '', data: searchCategories(query, categories) }];
    const recent = recentIds
      .map((id) => categories.find((c) => c.id === id))
      .filter((c): c is Category => Boolean(c) && isAssignable(c!, categories))
      .map((c) => ({ category: c, label: categoryLabel(c.id, categories) }));
    const grouped = buildCategoryTree(categories).map(({ main, subs }) => ({
      title: subs.length > 0 ? main.name : '',
      data: (subs.length > 0 ? subs : [main]).map((c) => ({ category: c, label: c.name })),
    }));
    return [...(recent.length > 0 ? [{ title: 'Recent', data: recent }] : []), ...grouped];
  }, [query, categories, recentIds]);

  const choose = (id: string) => {
    const next = [id, ...recentIds.filter((r) => r !== id)].slice(0, RECENT_LIMIT);
    AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
    onSelect(id);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }} onPress={onClose}>
        <Pressable
          onPress={() => null}
          style={{ backgroundColor: colors.cardBg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, height: '75%' }}
        >
          <View style={{ padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={{ color: colors.textLabel, fontWeight: '600', fontSize: fontSize.md, marginBottom: spacing.sm }}>Select Category</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search categories or keywords"
              placeholderTextColor={colors.textMuted}
              autoCorrect={false}
              clearButtonMode="while-editing"
              style={{ backgroundColor: colors.inputBg, color: colors.textPrimary, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle }}
            />
          </View>
          <SectionList
            sections={sections}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item, index) => `${item.category.id}-${index}`}
            stickySectionHeadersEnabled={false}
            ListEmptyComponent={
              <Text style={{ color: colors.textMuted, fontSize: fontSize.sm, padding: spacing.lg }}>
                No category matches “{query}”.
              </Text>
            }
            renderSectionHeader={({ section }) =>
              section.title ? (
                <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xs }}>
                  {section.title}
                </Text>
              ) : null
            }
            renderItem={({ item, section }) => {
              const selected = item.category.id === selectedId;
              const indented = Boolean(section.title) && section.title !== 'Recent';
              return (
                <TouchableOpacity
                  onPress={() => choose(item.category.id)}
                  style={{ paddingVertical: spacing.md, paddingRight: spacing.lg, paddingLeft: indented ? spacing.xl : spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: selected ? colors.primary : colors.textPrimary, fontSize: fontSize.sm }}>{item.label}</Text>
                    {item.matchedKeyword && (
                      <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 }}>matches “{item.matchedKeyword}”</Text>
                    )}
                  </View>
                  {selected && <Text style={{ color: colors.primary, fontSize: fontSize.sm }}>✓</Text>}
                </TouchableOpacity>
              );
            }}
          />
          {onManageCategories && (
            <TouchableOpacity
              onPress={() => { onClose(); onManageCategories(); }}
              style={{ padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border }}
            >
              <Text style={{ color: colors.link, fontSize: fontSize.sm, textAlign: 'center' }}>Add or Manage Categories</Text>
            </TouchableOpacity>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

export default CategoryPickerModal;
