import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_QR_CODE_URL: { public: true, static: true },
	PSQL_HOST: {},
	PSQL_PORT: { schema: (value) => value },
	PSQL_DATABASE: {},
	PSQL_USERNAME: {},
	PSQL_PASSWORD: {},
	PSQL_SSL_MODE: { schema: (value) => value },
	POSTGRES_JS_SETTINGS_IDLE_TIMEOUT: {},
	POSTGRES_JS_SETTINGS_MAX_LIFETIME: {}
});
