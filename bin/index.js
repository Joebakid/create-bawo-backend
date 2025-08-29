#!/usr/bin/env node
/* eslint-disable no-console */

// NAME: create-bawo-backend
// DESCRIPTION: Scaffold a production-ready Express API (JS/TS) with optional Swagger, Auth, Tests, Lint,
// and DBs (Prisma SQLite/Postgres, or Mongoose Mongo).

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const prompts = require("prompts");
const argName = process.argv[2];

// ---------- tiny helpers ----------
const write = (p, c) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, c);
};
const ensure = (p) => fs.mkdirSync(p, { recursive: true });
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");
// Use shell:false so args are not re-parsed by Windows shell
const run = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", cwd, shell: false });
  if (r.status !== 0) process.exit(r.status || 1);
};

(async () => {
  console.log("\n✨ create-bawo-backend — let’s build your API\n");

  const answers = await prompts([
    {
      type: "text",
      name: "name",
      message: "Project directory",
      initial: argName || "my-api",
    },
    {
      type: "select",
      name: "lang",
      message: "Language",
      choices: [
        { title: "TypeScript", value: "ts" },
        { title: "JavaScript", value: "js" },
      ],
      initial: 0,
    },
    {
      type: "multiselect",
      name: "tools",
      message: "Add tools",
      hint: "space = select",
      choices: [
        { title: "Swagger (OpenAPI UI)", value: "swagger", selected: true },
        { title: "Auth (JWT helpers)", value: "auth", selected: true },
        { title: "Vitest + Supertest", value: "tests", selected: true },
        { title: "ESLint + Prettier", value: "lint", selected: true },
      ],
    },
    {
      type: "select",
      name: "db",
      message: "Database integration",
      choices: [
        { title: "None", value: "none" },
        { title: "Prisma + SQLite", value: "prisma-sqlite" },
        { title: "Prisma + PostgreSQL", value: "prisma-postgres" },
        { title: "Mongoose + MongoDB", value: "mongoose-mongo" },
      ],
      initial: 0,
    },
    {
      type: "toggle",
      name: "install",
      message: "Install deps now?",
      active: "yes",
      inactive: "no",
      initial: true,
    },
  ]);

  const dir = path.resolve(process.cwd(), answers.name);
  ensure(dir);

  const isTS = answers.lang === "ts";
  const ext = isTS ? "ts" : "js";

  // ---------- package.json for generated app ----------
  const pkg = {
    name: answers.name,
    version: "0.1.0",
    private: true,
    type: "module",
    scripts: isTS
      ? {
          dev: "tsx watch src/server.ts",
          build: "tsc -p .",
          start: "node dist/server.js",
          test: answers.tools.includes("tests") ? "vitest run" : undefined,
          "test:watch": answers.tools.includes("tests") ? "vitest" : undefined,
          lint: answers.tools.includes("lint") ? "eslint ." : undefined,
          format: answers.tools.includes("lint") ? "prettier -w ." : undefined,
          "db:push":
            answers.db === "prisma-sqlite" || answers.db === "prisma-postgres"
              ? "prisma db push"
              : undefined,
        }
      : {
          dev: "nodemon src/server.js",
          start: "node src/server.js",
          test: answers.tools.includes("tests") ? "vitest run" : undefined,
          "test:watch": answers.tools.includes("tests") ? "vitest" : undefined,
          lint: answers.tools.includes("lint") ? "eslint ." : undefined,
          format: answers.tools.includes("lint") ? "prettier -w ." : undefined,
          "db:push":
            answers.db === "prisma-sqlite" || answers.db === "prisma-postgres"
              ? "prisma db push"
              : undefined,
        },
    engines: { node: ">=18.0.0" },
  };

  write(path.join(dir, "package.json"), JSON.stringify(pkg, null, 2));

  // ---------- tsconfig / jsconfig ----------
  if (isTS) {
    write(
      path.join(dir, "tsconfig.json"),
      `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "Bundler",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src"]
}
`
    );
  } else {
    write(
      path.join(dir, "jsconfig.json"),
      `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "Bundler",
    "checkJs": false
  },
  "include": ["src"]
}
`
    );
  }

  // ---------- env, gitignore, README ----------
  write(
    path.join(dir, ".env.example"),
    `PORT=4000
NODE_ENV=development
JWT_SECRET=devsecret_change_me
`
  );
  write(
    path.join(dir, ".gitignore"),
    `node_modules
.env
dist
coverage
.prisma
`
  );
  write(
    path.join(dir, "README.md"),
    `# ${answers.name}

Fast Node/Express API scaffolded by **create-bawo-backend**.

## Scripts
- \`npm run dev\` — start dev server (${isTS ? "tsx watch" : "nodemon"})
- \`npm start\` — start production server
- \`npm run build\` — build (TS only)
${answers.tools.includes("tests") ? "- `npm test` — run tests\n" : ""}${
      answers.tools.includes("lint")
        ? "- `npm run lint` / `npm run format`\n"
        : ""
    }${
      answers.db === "prisma-sqlite" || answers.db === "prisma-postgres"
        ? "- `npm run db:push` — create DB schema\n"
        : ""
    }

## Environment
Copy \`.env.example\` to \`.env\` and update values.
`
  );

  // ---------- src files ----------
  const src = path.join(dir, "src");
  ensure(src);

  // config/env
  write(
    path.join(src, `config.${ext}`),
    `import dotenv from 'dotenv';
dotenv.config();
export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: Number(process.env.PORT ?? 4000),
  JWT_SECRET: process.env.JWT_SECRET ?? 'devsecret_change_me',
};
`
  );

  // lib/logger
  ensure(path.join(src, "lib"));
  write(
    path.join(src, `lib/logger.${ext}`),
    `import pino from 'pino';
export const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
`
  );

  // lib/jwt (optional)
  if (answers.tools.includes("auth")) {
    ensure(path.join(src, "lib"));
    write(
      path.join(src, `lib/jwt.${ext}`),
      isTS
        ? `import jwt from 'jsonwebtoken';
import { env } from '../config';
export function sign(payload: object, expiresIn = '7d') {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn });
}
export function verify(token: string) {
  return jwt.verify(token, env.JWT_SECRET);
}
`
        : `import jwt from 'jsonwebtoken';
import { env } from '../config.js';
export function sign(payload, expiresIn = '7d') {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn });
}
export function verify(token) {
  return jwt.verify(token, env.JWT_SECRET);
}
`
    );
  }

  // routes
  ensure(path.join(src, "routes"));
  write(
    path.join(src, `routes/health.${ext}`),
    `import { Router } from 'express';
export const health = Router();
health.get('/health', (_, res) => {
  res.json({ ok: true, now: new Date().toISOString() });
});
`
  );

  if (answers.tools.includes("auth")) {
    write(
      path.join(src, `routes/auth.${ext}`),
      isTS
        ? `import { Router } from 'express';
import { z } from 'zod';
import { sign } from '../lib/jwt';

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(6) });
export const auth = Router();

auth.post('/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const token = sign({ sub: parsed.data.email });
  res.json({ token });
});
`
        : `import { Router } from 'express';
import { z } from 'zod';
import { sign } from '../lib/jwt.js';

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(6) });
export const auth = Router();

auth.post('/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const token = sign({ sub: parsed.data.email });
  res.json({ token });
});
`
    );
  }

  // openapi spec (optional)
  if (answers.tools.includes("swagger")) {
    ensure(path.join(src, "openapi"));
    const paths = {
      "/health": {
        get: {
          summary: "Healthcheck",
          responses: { 200: { description: "OK" } },
        },
      },
    };
    if (answers.tools.includes("auth")) {
      paths["/auth/login"] = {
        post: {
          summary: "Login",
          responses: { 200: { description: "Token" } },
        },
      };
    }
    write(
      path.join(src, "openapi/openapi.json"),
      JSON.stringify(
        {
          openapi: "3.0.3",
          info: { title: `${answers.name} API`, version: "0.1.0" },
          paths,
        },
        null,
        2
      )
    );
  }

  // app.(ts|js)
  write(
    path.join(src, `app.${ext}`),
    isTS
      ? `import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { health } from './routes/health';
${answers.tools.includes("auth") ? `import { auth } from './routes/auth';` : ""}
${
  answers.tools.includes("swagger")
    ? `import swaggerUi from 'swagger-ui-express';
import openapi from './openapi/openapi.json';`
    : ""
}

export const app = express();
app.use(express.json());
app.use(cors());
app.use(helmet());
app.use(rateLimit({ windowMs: 60_000, max: 120 }));
app.use(health);
${answers.tools.includes("auth") ? `app.use(auth);` : ""}
${
  answers.tools.includes("swagger")
    ? `app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));`
    : ""
}
`
      : `import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { health } from './routes/health.js';
${
  answers.tools.includes("auth")
    ? `import { auth } from './routes/auth.js';`
    : ""
}
${
  answers.tools.includes("swagger")
    ? `import swaggerUi from 'swagger-ui-express';
import openapi from './openapi/openapi.json' assert { type: 'json' };`
    : ""
}

export const app = express();
app.use(express.json());
app.use(cors());
app.use(helmet());
app.use(rateLimit({ windowMs: 60_000, max: 120 }));
app.use(health);
${answers.tools.includes("auth") ? `app.use(auth);` : ""}
${
  answers.tools.includes("swagger")
    ? `app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));`
    : ""
}
`
  );

  // server.(ts|js)
  write(
    path.join(src, `server.${ext}`),
    isTS
      ? `import { app } from './app';
import { env } from './config';
import { logger } from './lib/logger';

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'HTTP server ready');
});

process.on('SIGINT', () => server.close(() => process.exit(0)));
`
      : `import { app } from './app.js';
import { env } from './config.js';
import { logger } from './lib/logger.js';

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'HTTP server ready');
});

process.on('SIGINT', () => server.close(() => process.exit(0)));
`
  );

  // ---------- tests (optional) for generated app ----------
  if (answers.tools.includes("tests")) {
    write(
      path.join(dir, `vitest.config.${ext === "ts" ? "ts" : "js"}`),
      `export default { test: { environment: 'node', coverage: { reporter: ['text', 'html'] } } }`
    );
    ensure(path.join(dir, "tests"));
    write(
      path.join(dir, `tests/health.test.${ext}`),
      isTS
        ? `import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';

describe('health', () => {
  it('GET /health ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
`
        : `import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';

describe('health', () => {
  it('GET /health ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
`
    );
  }

  // ---------- Database integrations (optional) ----------
  if (answers.db === "prisma-sqlite" || answers.db === "prisma-postgres") {
    const isPg = answers.db === "prisma-postgres";
    const envLine = isPg
      ? "DATABASE_URL= postgresql://user:password@localhost:5432/mydb?schema=public\n"
      : "DATABASE_URL= file:./dev.db\n";
    write(path.join(dir, ".env"), read(path.join(dir, ".env")) || envLine);

    ensure(path.join(dir, "prisma"));
    write(
      path.join(dir, "prisma/schema.prisma"),
      `generator client { provider = "prisma-client-js" }
${
  isPg
    ? 'datasource db { provider = "postgresql" url = env("DATABASE_URL") }'
    : 'datasource db { provider = "sqlite" url = env("DATABASE_URL") }'
}
model User { id Int @id @default(autoincrement()) email String @unique createdAt DateTime @default(now()) }
`
    );

    write(
      path.join(src, `routes/users.${ext}`),
      `import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
export const users = Router();
users.get('/users', async (_, res) => { res.json(await prisma.user.findMany()); });
`
    );

    write(
      path.join(src, `app.${ext}`),
      read(path.join(src, `app.${ext}`)).replace(
        /app\.use\(health\);/,
        (m) => `${m}
import('./routes/users.${ext}').then(m=>app.use(m.users));`
      )
    );
  } else if (answers.db === "mongoose-mongo") {
    const envLine = "MONGO_URL= mongodb://localhost:27017/mydb\n";
    write(path.join(dir, ".env"), read(path.join(dir, ".env")) || envLine);

    write(
      path.join(src, `db.${ext}`),
      isTS
        ? `import mongoose from 'mongoose';
export async function connect(url: string) { if (mongoose.connection.readyState===1) return; await mongoose.connect(url); }
`
        : `import mongoose from 'mongoose';
export async function connect(url) { if (mongoose.connection.readyState===1) return; await mongoose.connect(url); }
`
    );

    write(
      path.join(src, `routes/users.${ext}`),
      `import { Router } from 'express';
import mongoose from 'mongoose';
const User = mongoose.models.User || mongoose.model('User', new mongoose.Schema({ email: { type: String, unique: true } }, { timestamps: true }));
export const users = Router();
users.get('/users', async (_, res) => { res.json(await User.find({}).lean()); });
`
    );

    write(
      path.join(src, `app.${ext}`),
      read(path.join(src, `app.${ext}`))
        .replace(
          /export const app = express\(\);/,
          isTS
            ? `export const app = express();
import { connect } from './db';
import { env } from './config';
connect(process.env.MONGO_URL || 'mongodb://localhost:27017/mydb').catch(console.error);`
            : `export const app = express();
import { connect } from './db.js';
import { env } from './config.js';
connect(process.env.MONGO_URL || 'mongodb://localhost:27017/mydb').catch(console.error);`
        )
        .replace(
          /app\.use\(health\);/,
          (m) => `${m}
import('./routes/users.${ext}').then(m=>app.use(m.users));`
        )
    );
  }

  // ---------- Docker ----------
  write(
    path.join(dir, "Dockerfile"),
    `FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
${isTS ? "RUN npm run build\n" : ""}EXPOSE 4000
CMD ["npm","start"]
`
  );

  // ---------- Dependencies for generated app ----------
  const baseDeps = [
    "express",
    "cors",
    "helmet",
    "zod",
    "pino",
    "dotenv",
    "express-rate-limit",
    answers.tools.includes("swagger") ? "swagger-ui-express" : null,
    answers.db === "mongoose-mongo" ? "mongoose" : null,
  ].filter(Boolean);

  const baseDev = [
    isTS ? "typescript" : null,
    isTS ? "tsx" : "nodemon",
    answers.tools.includes("tests") ? "vitest" : null,
    answers.tools.includes("tests") ? "supertest" : null,
    answers.tools.includes("lint") ? "eslint" : null,
    answers.tools.includes("lint") ? "prettier" : null,
    answers.tools.includes("lint") && isTS ? "@typescript-eslint/parser" : null,
    answers.tools.includes("lint") && isTS
      ? "@typescript-eslint/eslint-plugin"
      : null,
  ].filter(Boolean);

  if (answers.db === "prisma-sqlite" || answers.db === "prisma-postgres") {
    baseDeps.push("@prisma/client");
    baseDev.push("prisma");
  }

  if (answers.install) {
    run("npm", ["i", ...baseDeps], dir);
    if (baseDev.length) run("npm", ["i", "-D", ...baseDev], dir);
    if (answers.db === "prisma-sqlite" || answers.db === "prisma-postgres") {
      run("npx", ["prisma", "db", "push"], dir);
    }
  }

  console.log("\n✅ Done!\n");
  console.log(
    `Next steps:
  cd ${answers.name}
  ${answers.install ? "" : "npm i\n  "}${"npm run dev"}  # http://localhost:4000
  # Swagger UI: /docs (if added)
  # Healthcheck: GET /health`
  );
})();
