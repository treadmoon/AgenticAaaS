// Intents E2E Tests - BabataHR
// End-to-end tests for Intent (change request) lifecycle

import { test, expect } from '@playwright/test';

test.describe('Intents API', () => {
  let actorId: string;
  let positionId: string;
  let companyNodeId: string;

  test.beforeEach(async ({ request }) => {
    // Ensure API is healthy
    const health = await request.get('/health');
    expect(health.ok()).toBeTruthy();

    // Setup: Create company, position, and actor for intent tests
    const companyResponse = await request.post('/api/nodes', {
      data: {
        name: `Intent Corp ${Date.now()}`,
        type: 'COMPANY',
        budgetLimit: 1000000,
        hcQuota: 50
      }
    });
    const company = await companyResponse.json();
    companyNodeId = company.data.id;

    const positionResponse = await request.post('/api/positions', {
      data: {
        title: 'Test Position',
        nodeId: companyNodeId,
        status: 'VACANT'
      }
    });
    const position = await positionResponse.json();
    positionId = position.data.id;

    const actorResponse = await request.post('/api/actors', {
      data: {
        name: 'Test Actor',
        email: `actor.${Date.now()}@example.com`,
        status: 'ACTIVE'
      }
    });
    const actor = await actorResponse.json();
    actorId = actor.data.id;
  });

  test('should create a TERMINATE intent', async ({ request }) => {
    const response = await request.post('/api/intents', {
      data: {
        type: 'TERMINATE',
        actorId: actorId,
        exitType: 'voluntary',
        reason: 'Personal development',
        createdById: actorId
      }
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.data.type).toBe('TERMINATE');
    expect(body.data.status).toBe('PENDING');
    expect(body.data.actorId).toBe(actorId);
  });

  test('should create an ASSIGN intent', async ({ request }) => {
    const response = await request.post('/api/intents', {
      data: {
        type: 'ASSIGN',
        actorId: actorId,
        positionId: positionId,
        reason: 'New hire assignment',
        createdById: actorId
      }
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.data.type).toBe('ASSIGN');
    expect(body.data.actorId).toBe(actorId);
    expect(body.data.positionId).toBe(positionId);
  });

  test('should list intents with pagination', async ({ request }) => {
    // Create an intent first
    await request.post('/api/intents', {
      data: {
        type: 'TERMINATE',
        actorId: actorId,
        exitType: 'voluntary',
        reason: 'Test',
        createdById: actorId
      }
    });

    const response = await request.get('/api/intents?page=1&limit=10');

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data).toBeInstanceOf(Array);
    expect(body.meta).toHaveProperty('total');
  });

  test('should filter intents by status', async ({ request }) => {
    // Create pending intent
    await request.post('/api/intents', {
      data: {
        type: 'TERMINATE',
        actorId: actorId,
        exitType: 'voluntary',
        reason: 'Test',
        createdById: actorId
      }
    });

    const response = await request.get('/api/intents?status=PENDING');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.every((i: any) => i.status === 'PENDING')).toBeTruthy();
  });

  test('should filter intents by type', async ({ request }) => {
    const response = await request.get('/api/intents?type=TERMINATE');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.every((i: any) => i.type === 'TERMINATE')).toBeTruthy();
  });

  test('should get intent by id', async ({ request }) => {
    // Create intent
    const createResponse = await request.post('/api/intents', {
      data: {
        type: 'TERMINATE',
        actorId: actorId,
        exitType: 'voluntary',
        reason: 'Get by ID test',
        createdById: actorId
      }
    });
    const intent = await createResponse.json();

    // Get by ID
    const response = await request.get(`/api/intents/${intent.data.id}`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.id).toBe(intent.data.id);
  });

  test('should approve a pending intent', async ({ request }) => {
    // Create intent
    const createResponse = await request.post('/api/intents', {
      data: {
        type: 'TERMINATE',
        actorId: actorId,
        exitType: 'voluntary',
        reason: 'Approve test',
        createdById: actorId
      }
    });
    const intent = await createResponse.json();

    // Approve
    const response = await request.post(`/api/intents/${intent.data.id}/approve`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.status).toBe('APPROVED');
  });

  test('should reject a pending intent', async ({ request }) => {
    // Create intent
    const createResponse = await request.post('/api/intents', {
      data: {
        type: 'TERMINATE',
        actorId: actorId,
        exitType: 'voluntary',
        reason: 'Reject test',
        createdById: actorId
      }
    });
    const intent = await createResponse.json();

    // Reject
    const response = await request.post(`/api/intents/${intent.data.id}/reject`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.status).toBe('REJECTED');
  });

  test('should cancel a pending intent', async ({ request }) => {
    // Create intent
    const createResponse = await request.post('/api/intents', {
      data: {
        type: 'TERMINATE',
        actorId: actorId,
        exitType: 'voluntary',
        reason: 'Cancel test',
        createdById: actorId
      }
    });
    const intent = await createResponse.json();

    // Cancel
    const response = await request.post(`/api/intents/${intent.data.id}/cancel`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.status).toBe('CANCELLED');
  });

  test('should update intent status', async ({ request }) => {
    // Create intent
    const createResponse = await request.post('/api/intents', {
      data: {
        type: 'TERMINATE',
        actorId: actorId,
        exitType: 'voluntary',
        reason: 'Status update test',
        createdById: actorId
      }
    });
    const intent = await createResponse.json();

    // Update status via PATCH
    const response = await request.patch(`/api/intents/${intent.data.id}/status`, {
      data: { status: 'CANCELLED' }
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.status).toBe('CANCELLED');
  });

  test('should return 400 for invalid intent type', async ({ request }) => {
    const response = await request.post('/api/intents', {
      data: {
        type: 'INVALID_TYPE',
        actorId: actorId,
        createdById: actorId
      }
    });

    expect(response.status()).toBe(400);
  });

  test('should return 400 for missing required fields', async ({ request }) => {
    const response = await request.post('/api/intents', {
      data: {
        type: 'ASSIGN'
        // missing actorId and createdById
      }
    });

    expect(response.status()).toBe(400);
  });
});
