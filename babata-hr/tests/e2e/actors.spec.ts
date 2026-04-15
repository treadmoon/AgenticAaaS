// Actors E2E Tests - BabataHR
// End-to-end tests for Actor management flow

import { test, expect } from '@playwright/test';

test.describe('Actors API', () => {
  test.beforeEach(async ({ request }) => {
    // Ensure API is healthy
    const health = await request.get('/health');
    expect(health.ok()).toBeTruthy();
  });

  test('should create a new actor', async ({ request }) => {
    const response = await request.post('/api/actors', {
      data: {
        name: 'Alice Chen',
        email: `alice.e2e.${Date.now()}@example.com`,
        skillTags: ['TypeScript', 'Node.js'],
        status: 'ONBOARDING'
      }
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.data).toHaveProperty('id');
    expect(body.data.name).toBe('Alice Chen');
    expect(body.data.status).toBe('ONBOARDING');
  });

  test('should list actors with pagination', async ({ request }) => {
    const response = await request.get('/api/actors?page=1&limit=10');

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data).toBeInstanceOf(Array);
    expect(body.meta).toHaveProperty('total');
    expect(body.meta.page).toBe(1);
    expect(body.meta.limit).toBe(10);
  });

  test('should filter actors by status', async ({ request }) => {
    const response = await request.get('/api/actors?status=ACTIVE');

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data).toBeInstanceOf(Array);
  });

  test('should get actor by id', async ({ request }) => {
    // Create an actor first
    const createResponse = await request.post('/api/actors', {
      data: {
        name: 'Bob E2E',
        email: `bob.e2e.${Date.now()}@example.com`,
        status: 'ACTIVE'
      }
    });
    const created = await createResponse.json();

    // Get by ID
    const response = await request.get(`/api/actors/${created.data.id}`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.id).toBe(created.data.id);
    expect(body.data.name).toBe('Bob E2E');
  });

  test('should return 400 for invalid UUID', async ({ request }) => {
    const response = await request.get('/api/actors/invalid-uuid');
    expect(response.status()).toBe(400);
  });

  test('should return 404 for non-existent actor', async ({ request }) => {
    const response = await request.get('/api/actors/00000000-0000-0000-0000-000000000000');
    expect(response.status()).toBe(404);
  });

  test('should update actor', async ({ request }) => {
    // Create actor
    const createResponse = await request.post('/api/actors', {
      data: {
        name: 'Carol Original',
        email: `carol.e2e.${Date.now()}@example.com`,
        status: 'ACTIVE'
      }
    });
    const created = await createResponse.json();

    // Update
    const response = await request.patch(`/api/actors/${created.data.id}`, {
      data: { name: 'Carol Updated' }
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.name).toBe('Carol Updated');
  });

  test('should delete actor (soft delete)', async ({ request }) => {
    // Create actor
    const createResponse = await request.post('/api/actors', {
      data: {
        name: 'Dave Delete',
        email: `dave.e2e.${Date.now()}@example.com`,
        status: 'ACTIVE'
      }
    });
    const created = await createResponse.json();

    // Delete (soft delete - sets status to TERMINATED)
    const response = await request.delete(`/api/actors/${created.data.id}`);
    expect(response.status()).toBe(204);

    // Verify status changed to TERMINATED
    const getResponse = await request.get(`/api/actors/${created.data.id}`);
    expect(getResponse.status()).toBe(200);
    const body = await getResponse.json();
    expect(body.data.status).toBe('TERMINATED');
  });

  test('should update actor status', async ({ request }) => {
    // Create actor
    const createResponse = await request.post('/api/actors', {
      data: {
        name: 'Eve Status',
        email: `eve.e2e.${Date.now()}@example.com`,
        status: 'ACTIVE'
      }
    });
    const created = await createResponse.json();

    // Update status
    const response = await request.patch(`/api/actors/${created.data.id}/status`, {
      data: { status: 'INACTIVE' }
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.status).toBe('INACTIVE');
  });

  test('should reject duplicate email', async ({ request }) => {
    const email = `duplicate.${Date.now()}@example.com`;

    // Create first
    await request.post('/api/actors', {
      data: { name: 'First', email, status: 'ACTIVE' }
    });

    // Try duplicate
    const response = await request.post('/api/actors', {
      data: { name: 'Second', email, status: 'ACTIVE' }
    });
    expect(response.status()).toBeGreaterThanOrEqual(400);
  });
});
