import { useCallback, useEffect, useMemo, useState } from 'react';
import { SectionList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { getApiBase } from '../lib/api';
import { buildCategoryTree } from '../lib/categoryTree';
import { colors, fontSize, radius, spacing } from '../theme';
import type { Category } from '../types';
import type { ProjectsStackParamList } from '../navigation/ProjectsStack';

const API_BASE = getApiBase();

type Nav = NativeStackNavigationProp<ProjectsStackParamList, 'Categories'>;
type Route = RouteProp<ProjectsStackParamList, 'Categories'>;
type Editing = { id: string; mode: 'rename' | 'add-sub' } | null;

const inputStyle = { flex: 1, backgroundColor: colors.inputBg, color: colors.textPrimary, padding: spacing.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderSubtle } as const;

const blockedMessage = (body: { subcategoryCount?: number; expenseCount?: number; lineItemCount?: number; error?: string }) => {
  if (body.subcategoryCount) return `Has ${body.subcategoryCount} subcategor${body.subcategoryCount === 1 ? 'y' : 'ies'}. Delete them first.`;
  const parts: string[] = [];
  if (body.expenseCount) parts.push(`${body.expenseCount} expense${body.expenseCount !== 1 ? 's' : ''}`);
  if (body.lineItemCount) parts.push(`${body.lineItemCount} budget line item${body.lineItemCount !== 1 ? 's' : ''}`);
  return parts.length ? `Used by ${parts.join(' and ')}. Update those before deleting.` : body.error ?? 'Unable to delete';
};

const CategoriesScreen = () => {
  const { token } = useAuth();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { onCategoriesChange } = route.params ?? {};

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Editing>(null);
  const [editValue, setEditValue] = useState('');
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [confirmTemplate, setConfirmTemplate] = useState(false);

  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const applyList = useCallback((list: Category[]) => {
    setCategories(list);
    onCategoriesChange?.(list);
  }, [onCategoriesChange]);

  const fetchCategories = useCallback(async () => {
    const res = await fetch(`${API_BASE}/categories`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) applyList(((await res.json()) as { data: Category[] }).data);
    setLoading(false);
  }, [token, applyList]);

  useEffect(() => { fetchCategories(); }, [fetchCategories]);

  const setMessage = (id: string, message?: string) =>
    setMessages((prev) => { const next = { ...prev }; if (message) next[id] = message; else delete next[id]; return next; });

  const send = async (method: string, path: string, payload?: object) => {
    const res = await fetch(`${API_BASE}${path}`, { method, headers, body: payload ? JSON.stringify(payload) : undefined });
    const body = res.status === 204 ? {} : await res.json().catch(() => ({}));
    return { ok: res.ok, body };
  };

  const addMain = async () => {
    const name = newName.trim();
    if (!name) return;
    const { ok, body } = await send('POST', '/categories', { name });
    if (!ok) { setError(body.error ?? 'Unable to add category'); return; }
    setNewName('');
    setError('');
    await fetchCategories();
  };

  const saveEdit = async () => {
    if (!editing) return;
    const value = editValue.trim();
    const { id, mode } = editing;
    setEditing(null);
    if (!value) return;
    const { ok, body } = mode === 'rename'
      ? await send('PATCH', `/categories/${id}`, { name: value })
      : await send('POST', '/categories', { name: value, parentId: id });
    setMessage(id, ok ? undefined : body.error);
    if (ok) await fetchCategories();
  };

  const remove = async (id: string) => {
    const { ok, body } = await send('DELETE', `/categories/${id}`);
    setMessage(id, ok ? undefined : blockedMessage(body));
    if (ok) await fetchCategories();
  };

  const applyTemplate = async () => {
    setConfirmTemplate(false);
    const { ok, body } = await send('POST', '/categories/apply-template', {});
    if (!ok) { setError(body.error ?? 'Unable to apply the recommended categories'); return; }
    applyList(body.data as Category[]);
  };

  const sections = useMemo(
    () => buildCategoryTree(categories).map(({ main, subs }) => ({ main, data: subs })),
    [categories],
  );
  const hasHierarchy = categories.some((c) => c.parentId);

  const renderRow = (category: Category, isMain: boolean) => {
    const isEditing = editing?.id === category.id;
    return (
      <View style={{ paddingVertical: spacing.sm, paddingLeft: isMain ? 0 : spacing.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: colors.textPrimary, fontWeight: isMain ? '700' : '400', flex: 1, marginRight: spacing.sm }}>{category.name}</Text>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            {isMain && (
              <TouchableOpacity onPress={() => { setEditing({ id: category.id, mode: 'add-sub' }); setEditValue(''); }}>
                <Text style={{ color: colors.primary, fontSize: fontSize.sm }}>+ Sub</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => { setEditing({ id: category.id, mode: 'rename' }); setEditValue(category.name); }}>
              <Text style={{ color: colors.link, fontSize: fontSize.sm }}>Rename</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => remove(category.id)}>
              <Text style={{ color: colors.errorText, fontSize: fontSize.sm }}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
        {isEditing && (
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', marginTop: spacing.sm }}>
            <TextInput
              value={editValue}
              onChangeText={setEditValue}
              autoFocus
              placeholder={editing?.mode === 'add-sub' ? 'Subcategory name' : ''}
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              onSubmitEditing={saveEdit}
              style={inputStyle}
            />
            <TouchableOpacity onPress={saveEdit}>
              <Text style={{ color: colors.primary, fontSize: fontSize.sm, fontWeight: '600' }}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setEditing(null)}>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.sm }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}
        {messages[category.id] && (
          <Text style={{ color: colors.warningText, fontSize: fontSize.xs, marginTop: spacing.xs }}>{messages[category.id]}</Text>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.pageBg }} edges={['top']}>
      <View style={{ padding: spacing.xl, paddingBottom: spacing.md }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: spacing.sm }}>
          <Text style={{ color: colors.link, fontSize: fontSize.sm }}>← Back</Text>
        </TouchableOpacity>
        <Text style={{ color: colors.textPrimary, fontSize: fontSize.xl, fontWeight: '700' }}>Categories</Text>
      </View>

      {!hasHierarchy && !loading && (
        <View style={{ marginHorizontal: spacing.xl, marginBottom: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.cardBg }}>
          {confirmTemplate ? (
            <>
              <Text style={{ color: colors.textSecondary, fontSize: fontSize.sm }}>
                Adds 9 main categories with 45 subcategories and removes unused categories. Categories with expenses or budget lines are kept.
              </Text>
              <View style={{ flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm }}>
                <TouchableOpacity onPress={applyTemplate}>
                  <Text style={{ color: colors.primary, fontWeight: '700' }}>Apply</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setConfirmTemplate(false)}>
                  <Text style={{ color: colors.textMuted }}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <TouchableOpacity onPress={() => setConfirmTemplate(true)}>
              <Text style={{ color: colors.link, fontSize: fontSize.sm }}>Switch to the recommended main categories and subcategories →</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <View style={{ paddingHorizontal: spacing.xl, marginBottom: spacing.md }}>
        {error ? <Text style={{ color: colors.errorText, fontSize: fontSize.sm, marginBottom: spacing.xs }}>{error}</Text> : null}
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <TextInput
            value={newName}
            onChangeText={(v) => { setNewName(v); setError(''); }}
            placeholder="New main category"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
            onSubmitEditing={addMain}
            style={{ ...inputStyle, padding: spacing.md, borderRadius: radius.md }}
          />
          <TouchableOpacity onPress={addMain} style={{ backgroundColor: colors.primary, paddingHorizontal: spacing.lg, borderRadius: radius.md, justifyContent: 'center' }}>
            <Text style={{ color: colors.primaryText, fontWeight: '700' }}>Add</Text>
          </TouchableOpacity>
        </View>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }}
        ListEmptyComponent={<Text style={{ color: colors.textMuted, fontSize: fontSize.sm }}>{loading ? 'Loading...' : 'No categories yet.'}</Text>}
        renderSectionHeader={({ section }) => (
          <View style={{ marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
            {renderRow(section.main, true)}
          </View>
        )}
        renderItem={({ item }) => renderRow(item, false)}
      />
    </SafeAreaView>
  );
};

export default CategoriesScreen;
