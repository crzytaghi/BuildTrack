import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CategoryPicker from '../CategoryPicker';
import type { Category } from '../../types/projects';

const categories: Category[] = [
  { id: 'site', name: 'Site & General Conditions' },
  { id: 'temp', name: 'Temporary Facilities', parentId: 'site', keywords: ['Porta Potty'] },
  { id: 'waste', name: 'Waste & Cleanup', parentId: 'site', keywords: ['Dumpster'] },
];

beforeEach(() => localStorage.clear());

const openPicker = () => fireEvent.focus(screen.getByRole('combobox'));

describe('CategoryPicker', () => {
  it('shows the selected category with its main category', () => {
    render(<CategoryPicker categories={categories} value="temp" onChange={() => {}} />);
    expect(screen.getByRole('combobox')).toHaveValue('Site & General Conditions › Temporary Facilities');
  });

  it('groups subcategories under main category headings and hides mains as options', () => {
    render(<CategoryPicker categories={categories} value="" onChange={() => {}} />);
    openPicker();
    expect(screen.getByText('Site & General Conditions')).toBeInTheDocument();
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Temporary Facilities', 'Waste & Cleanup']);
  });

  it('searches by keyword and selects with the keyboard', () => {
    const onChange = vi.fn();
    render(<CategoryPicker categories={categories} value="" onChange={onChange} />);
    openPicker();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'dumpster' } });
    expect(screen.getByText(/matches “Dumpster”/)).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('waste');
  });

  it('puts recently used categories first', () => {
    const { unmount } = render(<CategoryPicker categories={categories} value="" onChange={() => {}} />);
    openPicker();
    fireEvent.click(screen.getByRole('option', { name: 'Waste & Cleanup' }));
    unmount();

    render(<CategoryPicker categories={categories} value="" onChange={() => {}} />);
    openPicker();
    expect(screen.getByText('Recent')).toBeInTheDocument();
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Site & General Conditions › Waste & Cleanup');
  });

  it('adds a subcategory inline and selects it', async () => {
    const created: Category = { id: 'new', name: 'Scaffolding', parentId: 'site' };
    const onCreate = vi.fn().mockResolvedValue(created);
    const onChange = vi.fn();
    render(<CategoryPicker categories={categories} value="" onChange={onChange} onCreate={onCreate} />);
    openPicker();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Scaffolding' } });
    fireEvent.click(screen.getByText('+ Add subcategory “Scaffolding”'));
    expect(screen.getByLabelText('Subcategory name')).toHaveValue('Scaffolding');
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith('new'));
    expect(onCreate).toHaveBeenCalledWith('Scaffolding', 'site');
  });
});
