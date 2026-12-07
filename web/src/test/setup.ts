import { expect, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';

/* Registered explicitly: the package's own 'vitest' entry extended a different `expect` instance here. */
expect.extend(matchers);
afterEach(() => cleanup());
