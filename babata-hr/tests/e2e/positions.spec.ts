// Positions E2E Tests - BabataHR
// End-to-end tests for Position management flow

import { test, expect } from '@playwright/test';

test.describe('Positions API', () => {
  let companyNodeId: string;

  test.beforeEach(async ({ request }) => {
    // Ensure API is healthy
    const health = await request.get('/health');
    expect(health.ok()).toBeTruthy();
  });

  test('should create a company node first', async ({ request }) => {
    const response = await request.post('/api/nodes', {
      data: {
        name: 'E2E Test Corp',
        type: 'COMPANY',
        budgetLimit: 1000000,
        hcQuota: 100
      }
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    companyNodeId = body.data.id;
    expect(body.data.type).toBe('COMPANY');
  });

  test('should create a position under company', async ({ request }) => {
    // Create company first
    const companyResponse = await request.post('/api/nodes', {
      data: {
        name: `Position Test Corp ${Date.now()}`,
        type: 'COMPANY',
        budgetLimit: 1000000,
        hcQuota: 50
      }
    });
    const company = await companyResponse.json();

    const response = await request.post('/api/positions', {
      data: {
        title: 'Software Engineer',
        nodeId: company.data.id,
        status: 'VACANT'
      }
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.data.title).toBe('Software Engineer');
    expect(body.data.status).toBe('VACANT');
  });

  test('should list positions with pagination', async ({ request }) => {
    const response = await request.get('/api/positions?page=1&limit=10');

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data).toBeInstanceOf(Array);
    expect(body.meta).toHaveProperty('total');
  });

  test('should filter positions by node', async ({ request }) => {
    // Create company
    const companyResponse = await request.post('/api/nodes', {
      data: {
        name: `Filter Test Corp ${Date.now()}`,
        type: 'COMPANY',
        budgetLimit: 500000,
        hcQuota: 20
      }
    });
    const company = await companyResponse.json();

    // Create position under company
    await request.post('/api/positions', {
      data: {
        title: 'Filtered Position',
        nodeId: company.data.id,
        status: 'VACANT'
      }
    });

    // Filter by nodeId
    const response = await request.get(`/api/positions?nodeId=${company.data.id}`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.every((p: any) => p.nodeId === company.data.id)).toBeTruthy();
  });

  test('should get position by id with details', async ({ request }) => {
    // Create company and position
    const companyResponse = await request.post('/api/nodes', {
      data: {
        name: `Details Corp ${Date.now()}`,
        type: 'COMPANY',
        budgetLimit: 500000,
        hcQuota: 20
      }
    });
    const company = await companyResponse.json();

    const createResponse = await request.post('/api/positions', {
      data: {
        title: 'Senior Engineer',
        nodeId: company.data.id,
        status: 'VACANT'
      }
    });
    const position = await createResponse.json();

    // Get by ID
    const response = await request.get(`/api/positions/${position.data.id}`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.id).toBe(position.data.id);
    expect(body.data.title).toBe('Senior Engineer');
  });

  test('should update position', async ({ request }) => {
    // Create company and position
    const companyResponse = await request.post('/api/nodes', {
      data: {
        name: `Update Corp ${Date.now()}`,
        type: 'COMPANY',
        budgetLimit: 500000,
        hcQuota: 20
      }
    });
    const company = await companyResponse.json();

    const createResponse = await request.post('/api/positions', {
      data: {
        title: 'Original Title',
        nodeId: company.data.id,
        status: 'VACANT'
      }
    });
    const position = await createResponse.json();

    // Update
    const response = await request.patch(`/api/positions/${position.data.id}`, {
      data: { title: 'Updated Title' }
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data.title).toBe('Updated Title');
  });

  test('should get position reports chain', async ({ request }) => {
    // Create company and position
    const companyResponse = await request.post('/api/nodes', {
      data: {
        name: `Chain Corp ${Date.now()}`,
        type: 'COMPANY',
        budgetLimit: 500000,
        hcQuota: 20
      }
    });
    const company = await companyResponse.json();

    const createResponse = await request.post('/api/positions', {
      data: {
        title: 'Chain Position',
        nodeId: company.data.id,
        status: 'VACANT'
      }
    });
    const position = await createResponse.json();

    // Get chain
    const response = await request.get(`/api/positions/${position.data.id}/chain`);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data).toBeInstanceOf(Array);
  });
});
