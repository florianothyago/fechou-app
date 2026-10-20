// Unit tests that sign public-booking tokens need a local-only key. Tests for
// missing/invalid production configuration still override and restore it.
process.env.JWT_SECRET ??= 'vitest-only-secret-at-least-32-characters'
