# Premium UI Enhancement — Phase 2 Audit

## 1. Current Shared Design System
The core shared design system relies on CSS variables defined in `src/index.css`. These variables expose colors as semantic tokens (e.g. `--color-background`, `--color-surface`, `--color-primary`, `--color-border`). Hardcoded Tailwind utility classes (e.g., `bg-indigo-600`) are mapped in the `@theme` block of `index.css` to translate directly to semantic tokens (e.g., `var(--color-primary)`). This correctly handles light and dark mode automatically for many components.

## 2. Existing Dashboard Layouts
- **Student Dashboard** (`src/components/student/StudentDashboard.tsx`): Has been successfully updated with a Bento-style layout, utilizing `var(--color-surface)` and `var(--color-primary)` along with subtle glassmorphic effects (e.g., fractional opacity `bg-[var(--color-surface)]/80` and `backdrop-blur-md`).
- **Industry Dashboard** (`src/components/industry/IndustryDashboard.tsx`): The current state features standard cards, gradients, and typical layout grids but lacks the glassmorphic premium aesthetic. It heavily relies on basic Tailwind colors that might require integration into the bento-style design framework.
- **Institution Dashboard** (`src/components/institution/InstitutionDashboard.tsx`): Very large file (67 KB), suggesting heavy data density. Uses standard styling. Requires bento-style organization and careful management of opaque tables.
- **Platform Admin Dashboard** (`src/components/admin/views/AdminDashboardView.tsx`): Administrative layout utilizing standard components. Must prioritize readability over heavy glass effects.

## 3. Hardcoded Colors
Most components use hardcoded utility classes (`text-gray-500`, `bg-blue-600`), which have been aliased to `--color-text-secondary`, `--color-primary` in the Tailwind `@theme` configuration. Any colors outside of this map (like specific raw hexes `bg-[#123456]`) may need manual attention if they break dark mode.

## 4. Existing Glass Effects & Reusability
The Student Dashboard achieved glassmorphism via `bg-[var(--color-surface)]/80 backdrop-blur-md`. This combination should be promoted to a shared standard for the remaining dashboards to ensure uniformity, specifically leveraging `.glass-card` or equivalent structures. 

## 5. Theme Inconsistencies & Duplicated Navigation
The application has unified headers (`Header.tsx`) and sidebars (`Sidebar.tsx`) that share layouts across all portals. The main inconsistency is the *visual style* between the upgraded Student Dashboard and the un-upgraded Industry/Institution/Admin dashboards.

## 6. Components Suitable for Reuse
- `Header.tsx`
- `Sidebar.tsx`
- The `BentoMetricCard` structure implemented in the Student Dashboard (can be abstracted or mirrored).

## 7. Files Planned for Modification
1. `src/components/industry/IndustryDashboard.tsx`
2. `src/components/institution/InstitutionDashboard.tsx`
3. `src/components/admin/views/AdminDashboardView.tsx`
4. (Optional) shared container components to prevent redundant glassmorphic CSS classes.
