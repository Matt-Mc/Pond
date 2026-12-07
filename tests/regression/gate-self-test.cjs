const { test, expect } = require('playwright/test');

test('controlled isolated-target gate assertion fails without credentials, fixtures, or network', () => {
  expect(false, 'controlled isolated-target gate assertion').toBe(true);
});
