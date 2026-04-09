// CLI Entry Point - BabataHR
// Commander.js based CLI for managing actors, positions, nodes, and intents

import { Command } from 'commander';
import { PrismaClient } from '@prisma/client';
import { ActorService } from '../services/actor.service.js';
import { PositionService } from '../services/position.service.js';
import { NodeService } from '../services/node.service.js';
import { IntentService } from '../services/intent.service.js';
import { EventService } from '../services/event.service.js';
import { ZeroOrphanPolicy } from '../policies/zero-orphan.policy.js';
import { BudgetPolicy } from '../policies/budget.policy.js';
import { CycleDetectionPolicy } from '../policies/cycle-detection.policy.js';
import { formatError } from '../lib/errors.js';

const prisma = new PrismaClient();
const program = new Command();

program
  .name('babata-hr')
  .description('BabataHR CLI - Organization Management System')
  .version('1.0.0');

const actorService = new ActorService(prisma);
const positionService = new PositionService(prisma);
const nodeService = new NodeService(prisma);
const intentService = new IntentService(prisma);
const eventService = new EventService(prisma);
const zeroOrphanPolicy = new ZeroOrphanPolicy(prisma);
const budgetPolicy = new BudgetPolicy(prisma);
const cycleDetectionPolicy = new CycleDetectionPolicy(prisma);

program
  .command('actor')
  .description('Manage actors')
  .argument('<action>', 'Action to perform: create, list, get, update, delete')
  .option('-i, --id <id>', 'Actor ID')
  .option('-n, --name <name>', 'Actor name')
  .option('-e, --email <email>', 'Actor email')
  .option('-s, --status <status>', 'Actor status')
  .option('-p, --position <positionId>', 'Position ID')
  .action(async (action: string, options: Record<string, string>) => {
    try {
      switch (action) {
        case 'create':
          if (!options.name || !options.email) {
            console.error('Name and email are required');
            process.exit(1);
          }
          const actor = await actorService.create({
            name: options.name,
            email: options.email,
            status: options.status as any
          });
          console.log('Actor created:', JSON.stringify(actor, null, 2));
          break;

        case 'list':
          const actors = await actorService.list();
          console.log('Actors:', JSON.stringify(actors, null, 2));
          break;

        case 'get':
          if (!options.id) {
            console.error('Actor ID is required');
            process.exit(1);
          }
          const actorDetails = await actorService.getByIdWithPosition(options.id);
          console.log('Actor details:', JSON.stringify(actorDetails, null, 2));
          break;

        case 'update':
          if (!options.id) {
            console.error('Actor ID is required');
            process.exit(1);
          }
          const updated = await actorService.update(options.id, {
            name: options.name,
            email: options.email,
            status: options.status as any
          });
          console.log('Actor updated:', JSON.stringify(updated, null, 2));
          break;

        case 'delete':
          if (!options.id) {
            console.error('Actor ID is required');
            process.exit(1);
          }
          await actorService.delete(options.id);
          console.log('Actor deleted');
          break;

        default:
          console.error(`Unknown action: ${action}`);
          process.exit(1);
      }
    } catch (error) {
      console.error('Error:', formatError(error));
      process.exit(1);
    }
  });

program
  .command('position')
  .description('Manage positions')
  .argument('<action>', 'Action to perform: create, list, get, update')
  .option('-i, --id <id>', 'Position ID')
  .option('-t, --title <title>', 'Position title')
  .option('-n, --node <nodeId>', 'Node ID')
  .option('-r, --reports <reportsToId>', 'Reports to Position ID')
  .option('-s, --status <status>', 'Position status')
  .option('-c, --comp <compPackageId>', 'Compensation package ID')
  .action(async (action: string, options: Record<string, string>) => {
    try {
      switch (action) {
        case 'create':
          if (!options.title || !options.node) {
            console.error('Title and node are required');
            process.exit(1);
          }
          const position = await positionService.create({
            title: options.title,
            nodeId: options.node,
            reportsToId: options.reports,
            compPackageId: options.comp
          });
          console.log('Position created:', JSON.stringify(position, null, 2));
          break;

        case 'list':
          const positions = await positionService.list();
          console.log('Positions:', JSON.stringify(positions, null, 2));
          break;

        case 'get':
          if (!options.id) {
            console.error('Position ID is required');
            process.exit(1);
          }
          const positionDetails = await positionService.getByIdWithDetails(options.id);
          console.log('Position details:', JSON.stringify(positionDetails, null, 2));
          break;

        case 'update':
          if (!options.id) {
            console.error('Position ID is required');
            process.exit(1);
          }
          const updated = await positionService.update(options.id, {
            title: options.title,
            reportsToId: options.reports,
            status: options.status as any
          });
          console.log('Position updated:', JSON.stringify(updated, null, 2));
          break;

        default:
          console.error(`Unknown action: ${action}`);
          process.exit(1);
      }
    } catch (error) {
      console.error('Error:', formatError(error));
      process.exit(1);
    }
  });

program
  .command('node')
  .description('Manage organizational nodes')
  .argument('<action>', 'Action to perform: create, list, get, update')
  .option('-i, --id <id>', 'Node ID')
  .option('-n, --name <name>', 'Node name')
  .option('-t, --type <type>', 'Node type: COMPANY, DIVISION, DEPARTMENT, TEAM')
  .option('-b, --budget <limit>', 'Budget limit')
  .option('-q, --quota <hcQuota>', 'Headcount quota')
  .option('-p, --parent <parentId>', 'Parent node ID')
  .option('-m, --manager <managerId>', 'Manager actor ID')
  .action(async (action: string, options: Record<string, string>) => {
    try {
      switch (action) {
        case 'create':
          if (!options.name || !options.type || !options.budget || !options.quota) {
            console.error('Name, type, budget, and quota are required');
            process.exit(1);
          }
          const node = await nodeService.create({
            name: options.name,
            type: options.type as any,
            budgetLimit: parseFloat(options.budget),
            hcQuota: parseInt(options.quota, 10),
            parentId: options.parent,
            managerId: options.manager
          });
          console.log('Node created:', JSON.stringify(node, null, 2));
          break;

        case 'list':
          const nodes = await nodeService.list();
          console.log('Nodes:', JSON.stringify(nodes, null, 2));
          break;

        case 'get':
          if (!options.id) {
            console.error('Node ID is required');
            process.exit(1);
          }
          const nodeDetails = await nodeService.getByIdWithRelations(options.id);
          console.log('Node details:', JSON.stringify(nodeDetails, null, 2));
          break;

        case 'update':
          if (!options.id) {
            console.error('Node ID is required');
            process.exit(1);
          }
          const updated = await nodeService.update(options.id, {
            name: options.name,
            budgetLimit: options.budget ? parseFloat(options.budget) : undefined,
            hcQuota: options.quota ? parseInt(options.quota, 10) : undefined,
            managerId: options.manager
          });
          console.log('Node updated:', JSON.stringify(updated, null, 2));
          break;

        default:
          console.error(`Unknown action: ${action}`);
          process.exit(1);
      }
    } catch (error) {
      console.error('Error:', formatError(error));
      process.exit(1);
    }
  });

program
  .command('intent')
  .description('Manage intents')
  .argument('<action>', 'Action to perform: create, list, get, approve, reject, execute')
  .option('-i, --id <id>', 'Intent ID')
  .option('-y, --type <type>', 'Intent type: ASSIGN, TRANSFER, TERMINATE, UPDATE_COMP')
  .option('-a, --actor <actorId>', 'Actor ID')
  .option('-p, --position <positionId>', 'Position ID')
  .option('-c, --comp <compPackageId>', 'Compensation package ID')
  .option('-r, --reason <reason>', 'Reason')
  .option('-e, --exitType <exitType>', 'Exit type: voluntary, involuntary, retirement')
  .option('-b, --by <createdById>', 'Created by Actor ID')
  .action(async (action: string, options: Record<string, string>) => {
    try {
      switch (action) {
        case 'create':
          if (!options.type || !options.actor || !options.by) {
            console.error('Type, actor, and createdBy are required');
            process.exit(1);
          }
          const intent = await intentService.create({
            type: options.type as any,
            actorId: options.actor,
            positionId: options.position,
            compPackageId: options.comp,
            reason: options.reason,
            exitType: options.exitType as any,
            createdById: options.by
          });
          console.log('Intent created:', JSON.stringify(intent, null, 2));
          break;

        case 'list':
          const intents = await intentService.list();
          console.log('Intents:', JSON.stringify(intents, null, 2));
          break;

        case 'get':
          if (!options.id) {
            console.error('Intent ID is required');
            process.exit(1);
          }
          const intentDetails = await intentService.getByIdWithDetails(options.id);
          console.log('Intent details:', JSON.stringify(intentDetails, null, 2));
          break;

        case 'approve':
          if (!options.id) {
            console.error('Intent ID is required');
            process.exit(1);
          }
          const approved = await intentService.approve(options.id);
          console.log('Intent approved:', JSON.stringify(approved, null, 2));
          break;

        case 'reject':
          if (!options.id) {
            console.error('Intent ID is required');
            process.exit(1);
          }
          const rejected = await intentService.reject(options.id);
          console.log('Intent rejected:', JSON.stringify(rejected, null, 2));
          break;

        case 'execute':
          if (!options.id) {
            console.error('Intent ID is required');
            process.exit(1);
          }
          const executed = await intentService.execute(options.id);
          console.log('Intent executed:', JSON.stringify(executed, null, 2));
          break;

        default:
          console.error(`Unknown action: ${action}`);
          process.exit(1);
      }
    } catch (error) {
      console.error('Error:', formatError(error));
      process.exit(1);
    }
  });

program
  .command('history')
  .description('Get entity history')
  .argument('<type>', 'Type: actor, position')
  .argument('<id>', 'Entity ID')
  .option('-f, --from <from>', 'From date (ISO format)')
  .option('-t, --to <to>', 'To date (ISO format)')
  .action(async (type: string, id: string, options: Record<string, string>) => {
    try {
      if (type === 'actor') {
        const history = await eventService.getActorHistory(id, {
          from: options.from ? new Date(options.from) : undefined,
          to: options.to ? new Date(options.to) : undefined
        });
        console.log('Actor history:', JSON.stringify(history, null, 2));
      } else if (type === 'position') {
        const history = await eventService.getPositionHistory(id, {
          from: options.from ? new Date(options.from) : undefined,
          to: options.to ? new Date(options.to) : undefined
        });
        console.log('Position history:', JSON.stringify(history, null, 2));
      } else {
        console.error('Unknown type. Use: actor, position');
        process.exit(1);
      }
    } catch (error) {
      console.error('Error:', formatError(error));
      process.exit(1);
    }
  });

program
  .command('policy')
  .description('Evaluate policies')
  .argument('<type>', 'Policy type: orphan, budget, cycle')
  .option('-a, --actor <actorId>', 'Actor ID')
  .option('-n, --node <nodeId>', 'Node ID')
  .option('-p, --position <positionId>', 'Position ID')
  .option('-c, --comp <compPackageId>', 'Compensation package ID')
  .action(async (type: string, options: Record<string, string>) => {
    try {
      if (type === 'orphan' && options.actor) {
        const result = await zeroOrphanPolicy.evaluateTermination(options.actor);
        console.log('Zero-Orphan Policy result:', JSON.stringify(result, null, 2));
      } else if (type === 'budget' && options.position && options.comp) {
        const result = await budgetPolicy.evaluateCompPackageLink(options.position, options.comp);
        console.log('Budget Policy result:', JSON.stringify(result, null, 2));
      } else if (type === 'cycle' && options.position) {
        const result = await cycleDetectionPolicy.evaluateReportsToChange(options.position, options.position);
        console.log('Cycle Detection result:', JSON.stringify(result, null, 2));
      } else {
        console.error('Invalid policy evaluation request');
        process.exit(1);
      }
    } catch (error) {
      console.error('Error:', formatError(error));
      process.exit(1);
    }
  });

export async function runCLI(args: string[]): Promise<void> {
  await program.parseAsync(args);
}

program.parse(process.argv);
