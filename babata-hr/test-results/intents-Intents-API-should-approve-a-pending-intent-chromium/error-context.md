# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: intents.spec.ts >> Intents API >> should approve a pending intent
- Location: tests/e2e/intents.spec.ts:150:3

# Error details

```
TypeError: Cannot read properties of undefined (reading 'id')
```

# Test source

```ts
  1   | // Intents E2E Tests - BabataHR
  2   | // End-to-end tests for Intent (change request) lifecycle
  3   | 
  4   | import { test, expect } from '@playwright/test';
  5   | 
  6   | test.describe('Intents API', () => {
  7   |   let actorId: string;
  8   |   let positionId: string;
  9   |   let companyNodeId: string;
  10  | 
  11  |   test.beforeEach(async ({ request }) => {
  12  |     // Ensure API is healthy
  13  |     const health = await request.get('/health');
  14  |     expect(health.ok()).toBeTruthy();
  15  | 
  16  |     // Setup: Create company, position, and actor for intent tests
  17  |     const companyResponse = await request.post('/api/nodes', {
  18  |       data: {
  19  |         name: `Intent Corp ${Date.now()}`,
  20  |         type: 'COMPANY',
  21  |         budgetLimit: 1000000,
  22  |         hcQuota: 50
  23  |       }
  24  |     });
  25  |     const company = await companyResponse.json();
  26  |     companyNodeId = company.data.id;
  27  | 
  28  |     const positionResponse = await request.post('/api/positions', {
  29  |       data: {
  30  |         title: 'Test Position',
  31  |         nodeId: companyNodeId,
  32  |         status: 'VACANT'
  33  |       }
  34  |     });
  35  |     const position = await positionResponse.json();
  36  |     positionId = position.data.id;
  37  | 
  38  |     const actorResponse = await request.post('/api/actors', {
  39  |       data: {
  40  |         name: 'Test Actor',
  41  |         email: `actor.${Date.now()}@example.com`,
  42  |         status: 'ACTIVE'
  43  |       }
  44  |     });
  45  |     const actor = await actorResponse.json();
> 46  |     actorId = actor.data.id;
      |                          ^ TypeError: Cannot read properties of undefined (reading 'id')
  47  |   });
  48  | 
  49  |   test('should create a TERMINATE intent', async ({ request }) => {
  50  |     const response = await request.post('/api/intents', {
  51  |       data: {
  52  |         type: 'TERMINATE',
  53  |         actorId: actorId,
  54  |         exitType: 'voluntary',
  55  |         reason: 'Personal development',
  56  |         createdById: actorId
  57  |       }
  58  |     });
  59  | 
  60  |     expect(response.status()).toBe(201);
  61  |     const body = await response.json();
  62  |     expect(body.data.type).toBe('TERMINATE');
  63  |     expect(body.data.status).toBe('PENDING');
  64  |     expect(body.data.actorId).toBe(actorId);
  65  |   });
  66  | 
  67  |   test('should create an ASSIGN intent', async ({ request }) => {
  68  |     const response = await request.post('/api/intents', {
  69  |       data: {
  70  |         type: 'ASSIGN',
  71  |         actorId: actorId,
  72  |         positionId: positionId,
  73  |         reason: 'New hire assignment',
  74  |         createdById: actorId
  75  |       }
  76  |     });
  77  | 
  78  |     expect(response.status()).toBe(201);
  79  |     const body = await response.json();
  80  |     expect(body.data.type).toBe('ASSIGN');
  81  |     expect(body.data.actorId).toBe(actorId);
  82  |     expect(body.data.positionId).toBe(positionId);
  83  |   });
  84  | 
  85  |   test('should list intents with pagination', async ({ request }) => {
  86  |     // Create an intent first
  87  |     await request.post('/api/intents', {
  88  |       data: {
  89  |         type: 'TERMINATE',
  90  |         actorId: actorId,
  91  |         exitType: 'voluntary',
  92  |         reason: 'Test',
  93  |         createdById: actorId
  94  |       }
  95  |     });
  96  | 
  97  |     const response = await request.get('/api/intents?page=1&limit=10');
  98  | 
  99  |     expect(response.status()).toBe(200);
  100 |     const body = await response.json();
  101 |     expect(body.data).toBeInstanceOf(Array);
  102 |     expect(body.meta).toHaveProperty('total');
  103 |   });
  104 | 
  105 |   test('should filter intents by status', async ({ request }) => {
  106 |     // Create pending intent
  107 |     await request.post('/api/intents', {
  108 |       data: {
  109 |         type: 'TERMINATE',
  110 |         actorId: actorId,
  111 |         exitType: 'voluntary',
  112 |         reason: 'Test',
  113 |         createdById: actorId
  114 |       }
  115 |     });
  116 | 
  117 |     const response = await request.get('/api/intents?status=PENDING');
  118 |     expect(response.status()).toBe(200);
  119 |     const body = await response.json();
  120 |     expect(body.data.every((i: any) => i.status === 'PENDING')).toBeTruthy();
  121 |   });
  122 | 
  123 |   test('should filter intents by type', async ({ request }) => {
  124 |     const response = await request.get('/api/intents?type=TERMINATE');
  125 |     expect(response.status()).toBe(200);
  126 |     const body = await response.json();
  127 |     expect(body.data.every((i: any) => i.type === 'TERMINATE')).toBeTruthy();
  128 |   });
  129 | 
  130 |   test('should get intent by id', async ({ request }) => {
  131 |     // Create intent
  132 |     const createResponse = await request.post('/api/intents', {
  133 |       data: {
  134 |         type: 'TERMINATE',
  135 |         actorId: actorId,
  136 |         exitType: 'voluntary',
  137 |         reason: 'Get by ID test',
  138 |         createdById: actorId
  139 |       }
  140 |     });
  141 |     const intent = await createResponse.json();
  142 | 
  143 |     // Get by ID
  144 |     const response = await request.get(`/api/intents/${intent.data.id}`);
  145 |     expect(response.status()).toBe(200);
  146 |     const body = await response.json();
```