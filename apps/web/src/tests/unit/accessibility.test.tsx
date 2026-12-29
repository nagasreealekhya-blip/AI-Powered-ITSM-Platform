import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import axe from 'axe-core';

describe('Accessibility (axe-core)', () => {
  beforeEach(() => {
    // Reset document body
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('should have no axe violations on a sample form', async () => {
    document.body.innerHTML = `
      <main>
        <form>
          <label for="email">Email</label>
          <input type="email" id="email" name="email" required />
          <button type="submit">Submit</button>
        </form>
      </main>
    `;

    const results = await axe.run(document.body);
    expect(results.violations).toEqual([]);
  });

  it('should detect missing label as violation', async () => {
    document.body.innerHTML = `
      <input type="email" id="email" name="email" required />
    `;

    const results = await axe.run(document.body);
    const labelViolations = results.violations.filter(
      (v) => v.id === 'label' || v.id === 'aria-label' || v.id === 'title',
    );
    expect(labelViolations.length).toBeGreaterThan(0);
  });
});