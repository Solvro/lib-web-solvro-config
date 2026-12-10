# @solvro/config

[![CI](https://github.com/Solvro/lib-web-solvro-config/workflows/CI/badge.svg)](https://github.com/Solvro/lib-web-solvro-config/actions/workflows/ci.yml)
[![Integration Tests](https://github.com/Solvro/lib-web-solvro-config/workflows/Integration%20Tests/badge.svg)](https://github.com/Solvro/lib-web-solvro-config/actions/workflows/integration-tests.yml)
[![pkg.pr.new](https://pkg.pr.new/badge/Solvro/lib-web-solvro-config)](https://pkg.pr.new/~/Solvro/lib-web-solvro-config)

## Instalacja

Wszystkie konfiguracje są zawarte w jednej paczce `@solvro/config`. Aby zainstalować:

### Tryb interaktywny (zalecany)

```sh
npx @solvro/config
```

lub

```sh
pnpm dlx @solvro/config
```

I przeklikaj się przez kreatora, polecam klikać cały czas enter, to dostaniesz zalecane konfiguracje. Można uruchamiać pare razy :3

### Tryb nieinteraktywny (z flagami CLI)

Jeśli pracujesz w środowisku bez interaktywnej powłoki (np. CI/CD), możesz użyć flag CLI:

```sh
# Zainstaluj wszystkie narzędzia
npx @solvro/config --all
# lub
pnpm dlx @solvro/config --all

# Zainstaluj wybrane narzędzia
npx @solvro/config --eslint --prettier --commitlint
# lub
pnpm dlx @solvro/config --eslint --prettier --commitlint

# Wymuś instalację bez sprawdzania Git
npx @solvro/config --force --all
# lub
pnpm dlx @solvro/config --force --all
```

#### Dostępne flagi

- `--all`, `-a` - zainstaluj wszystkie narzędzia (ESLint, Prettier, GitHub Actions, Commitlint)
- `--eslint` - zainstaluj konfigurację ESLint
- `--prettier` - zainstaluj konfigurację Prettier
- `--gh-action` - zainstaluj GitHub Actions
- `--commitlint` - zainstaluj konfigurację Commitlint
- `--force`, `-f` - pomiń sprawdzenie czy Git jest czysty
- `--help` - wyświetl pomoc

## Prettier

Aby użyć configu dodaj to pole w `package.json`:

```json
{
  "prettier": "@solvro/config/prettier"
}
```

Przy używaniu pnpm kreator dodaje też `pnpm-lock.yaml` do `.prettierignore` (tworzy plik, jeśli go nie ma).

## ESLint

Wymagany jest `eslint` w wersji `9` oraz package.json powinien mieć pole

```json
{
  "type": "module"
}
```

Konfiguracja eslinta:

```js
// eslint.config.js
import { solvro } from "@solvro/config/eslint";

export default solvro();
```

Config sam wykryje czy używasz NextJSa czy Adonisa.

## Development & Testing

### Integration Tests

Projekt zawiera kompleksowe testy integracyjne, które testują instalację i działanie konfiguracji na świeżej aplikacji Next.js:

```sh
# Uruchom testy integracyjne lokalnie
npm run test:integration

# Lub bezpośrednio
./scripts/test-integration.sh
```

### Continuous Integration

Testy integracyjne są automatycznie uruchamiane w CI/CD dla:

- Różnych wersji Node.js (20, 22)
- Różnych wersji Next.js (latest, canary)
- Testowania poszczególnych narzędzi (ESLint, Prettier, Commitlint, GitHub Actions)
- Warunków błędów i edge cases

Testy obejmują:

- ✅ Tworzenie świeżej aplikacji Next.js
- ✅ Instalację @solvro/config
- ✅ Konfigurację wszystkich narzędzi
- ✅ Uruchamianie ESLint i Prettier
- ✅ Weryfikację formatowania kodu
- ✅ Build aplikacji Next.js
- ✅ Testowanie warunków błędów

## Prawa autorskie

Copyright © 2024-2026 KN Solvro

Licencja: [MPL v2.0](./LICENSE.md)

Pierwotny twórca: [Bartosz Gotowski](https://github.com/Rei-x)

Utrzymuje: [Konrad Guzek](https://github.com/kguzek)

Stworzone na podstawie projektu [antfu/eslint-config](https://github.com/antfu/eslint-config), którego licencja dostępna jest w pliku [LICENSE2.md](./LICENSE2.md)
