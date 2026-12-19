import Joi from "joi";

export type Env = { databaseUrl: string; port: number; tuitionPerCredit: number };

const envSchema = Joi.object({
  DATABASE_URL: Joi.string().required(),
  PORT: Joi.number().integer().positive().default(3000),
  TUITION_PER_CREDIT: Joi.number().integer().positive().default(500000),
}).unknown(true);

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const { error, value } = envSchema.validate(source);
  if (error) throw new Error(`Invalid environment: ${error.message}`);
  return {
    databaseUrl: value.DATABASE_URL,
    port: value.PORT,
    tuitionPerCredit: value.TUITION_PER_CREDIT,
  };
}
