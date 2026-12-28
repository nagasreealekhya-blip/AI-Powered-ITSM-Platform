# Design System — AI-Powered ITSM Platform

## 1. Design Principles

- **Enterprise-grade**: Clean, professional, data-dense interfaces for service desk agents
- **Accessible**: WCAG 2.1 AA compliance, keyboard navigation, screen reader support
- **Responsive**: 320px to 4K, mobile-first with collapsible sidebar
- **Consistent**: Single source of truth for colors, spacing, typography, components

## 2. Design Tokens

### Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--brand-blue` | `#2563eb` | Primary actions, links, active states |
| `--brand-dark` | `#0f172a` | Background, headers, text |
| `--brand-gray` | `#64748b` | Secondary text, muted elements |
| `--success` | `#22c55e` | Success states, resolved tickets |
| `--warning` | `#eab308` | Warning states, pending tickets |
| `--destructive` | `#ef4444` | Error states, critical priority, deletions |
| `--info` | `#3b82f6` | Informational states, in-progress tickets |

### Semantic Color Mapping (Priority)

| Priority | Token | Badge Variant |
|----------|-------|---------------|
| P1 - Critical | `#ef4444` | destructive |
| P2 - High | `#f97316` | warning |
| P3 - Medium | `#eab308` | secondary |
| P4 - Low | `#22c55e` | outline |

### Spacing Scale

| Token | Value | Usage |
|-------|-------|-------|
| `space-1` | 0.25rem (4px) | Tight element grouping |
| `space-2` | 0.5rem (8px) | Component padding |
| `space-3` | 0.75rem (12px) | Card content padding |
| `space-4` | 1rem (16px) | Section spacing |
| `space-6` | 1.5rem (24px) | Page section gaps |

### Typography

| Token | Size | Weight | Usage |
|-------|------|--------|-------|
| `text-xs` | 0.75rem | 400 | Captions, helper text |
| `text-sm` | 0.875rem | 400 | Body, table content |
| `text-base` | 1rem | 400 | Default body |
| `text-lg` | 1.125rem | 500 | Card titles |
| `text-xl` | 1.25rem | 600 | Page headings |
| `text-2xl` | 1.5rem | 700 | Main page titles |

### Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `rounded-md` | 0.375rem (6px) | Buttons, inputs, cards |
| `rounded-lg` | 0.5rem (8px) | Modal, large cards |
| `rounded-full` | 9999px | Avatars, badges, pills |

## 3. Component Library

All UI components live in `apps/web/src/components/ui/`:

| Component | File | Props |
|-----------|------|-------|
| Button | `Button.tsx` | variant, size, disabled, onClick |
| Input | `Input.tsx` | id, type, value, onChange, required, disabled |
| Label | `Label.tsx` | htmlFor, children |
| Card | `Card.tsx` | children (header, content, footer sub-components) |
| Badge | `Badge.tsx` | variant, className, children |
| Table | `Table.tsx` | Header, Body, Row, Cell, Head sub-components |
| Alert | `Alert.tsx` | variant, role, children |
| Select | `Select.tsx` | value, onValueChange, disabled, options |
| Toast | `Toast.tsx` | open, onClose, title, description |

### Card Sub-components

`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`

### Table Sub-components

`Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`

## 4. Dark Mode

- Implemented via `dark:` class strategy in Tailwind CSS
- Toggle persisted in `localStorage` under key `theme`
- System preference respected on first visit (`prefers-color-scheme`)
- Toggle located in Navbar (top-right)

## 5. Accessibility (WCAG 2.1 AA)

| Requirement | Implementation | Status |
|-------------|---------------|--------|
| Skip to content link | `#skip-link` in Layout | ✅ |
| Keyboard navigation | All interactive elements focusable | ✅ |
| Focus visible | 2px blue ring on `:focus-visible` | ✅ |
| ARIA labels | Buttons, inputs, nav, notifications | ✅ |
| Color contrast | 4.5:1 minimum for normal text | ✅ |
| Screen reader | Semantic HTML + ARIA attributes | ✅ |
| Reduced motion | Respects `prefers-reduced-motion` | ✅ |
| Zoom up to 200% | Flexible layouts, no fixed widths | ✅ |

## 6. Responsive Breakpoints

| Breakpoint | Value | Layout |
|------------|-------|--------|
| `sm` | 640px | Single column, stacked cards |
| `md` | 768px | Two-column grid |
| `lg` | 1024px | Three-column grid, sidebar visible |
| `xl` | 1280px | Full dashboard layout |

## 7. Usage Example

```tsx
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';

export function MyComponent() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ticket Form</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" type="text" required />
          </div>
          <Button type="submit">Create Ticket</Button>
        </div>
      </CardContent>
    </Card>
  );
}
```

## 8. Compliance

- **WCAG 2.1 AA**: Target 0 axe-core violations (enforced in CI)
- **Responsive**: Tested on 320px, 768px, 1024px, 1920px, 2560px
- **Cross-browser**: Chrome, Firefox, Safari, Edge