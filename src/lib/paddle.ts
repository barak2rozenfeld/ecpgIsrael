function readPaddleEnvironment() {
  const value = process.env.NEXT_PUBLIC_PADDLE_ENV;
  if (value === "sandbox" || value === "production") {
    return value;
  }
  throw new Error(
    'NEXT_PUBLIC_PADDLE_ENV must be set to "sandbox" or "production".'
  );
}

export const paddleEnvironment = readPaddleEnvironment();

export const isSandbox = paddleEnvironment === "sandbox";

const liveClientToken = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN ?? "";
const sandboxClientToken =
  process.env.NEXT_PUBLIC_PADDLE_SANDBOX_CLIENT_TOKEN ?? "";

export const paddleClientToken = isSandbox ? sandboxClientToken : liveClientToken;

export const paddleTokenMatchesEnvironment = isSandbox
  ? paddleClientToken.startsWith("test_")
  : paddleClientToken.startsWith("live_");

export const isPaddleConfigured =
  Boolean(paddleClientToken) && paddleTokenMatchesEnvironment;
