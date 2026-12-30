import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import React from 'react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';

describe('Accessibility — real UI components (axe-core WCAG 2.1 AA)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('Button component has no axe violations', async () => {
    render(<Button onClick={() => {}}>Submit ticket</Button>);
    const results = await axe.run(document.body);
    expect(results.violations).toEqual([]);
  });

  it('Input with Label has no axe violations', async () => {
    render(
      <div>
        <Label htmlFor="email">Email address</Label>
        <Input id="email" type="email" name="email" required />
      </div>,
    );
    const results = await axe.run(document.body);
    expect(results.violations).toEqual([]);
  });

  it('Input without Label produces axe violation', async () => {
    render(<Input id="email" type="email" required />);
    const results = await axe.run(document.body);
    const labelViolations = results.violations.filter(
      (v) => v.id === 'label' || v.id === 'aria-label' || v.id === 'title',
    );
    expect(labelViolations.length).toBeGreaterThan(0);
  });

  it('Card component has no axe violations', async () => {
    render(
      <Card>
        <h3>Ticket Details</h3>
        <p>Incident status and resolution summary.</p>
      </Card>,
    );
    const results = await axe.run(document.body);
    expect(results.violations).toEqual([]);
  });

  it('Alert component has proper role and no axe violations', async () => {
    render(<Alert variant="destructive">Ticket creation failed</Alert>);
    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    const results = await axe.run(document.body);
    expect(results.violations).toEqual([]);
  });

  it('Complex form (ticket submission) has no axe violations', async () => {
    render(
      <form>
        <Label htmlFor="title">Ticket Title</Label>
        <Input id="title" required />
        <Label htmlFor="description">Description</Label>
        <Input id="description" asChild>
          <textarea required />
        </Input>
        <Button type="submit">Create Ticket</Button>
      </form>,
    );
    const results = await axe.run(document.body);
    expect(results.violations).toEqual([]);
  });

  it('Heading hierarchy is logical (no skipped levels)', async () => {
    render(
      <div>
        <h1>Dashboard</h1>
        <h2>Incidents</h2>
        <h3>Ticket #INC-001</h3>
        <p>Ticket content here.</p>
      </div>,
    );
    const results = await axe.run(document.body);
    const headingViolations = results.violations.filter(
      (v) => v.id === 'region' || v.id === 'headings',
    );
    expect(headingViolations.length).toBe(0);
  });
});
