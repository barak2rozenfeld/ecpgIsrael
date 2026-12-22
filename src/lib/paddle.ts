export const paddleClientToken =
  process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN ?? "";

export const paddleEnvironment =
  process.env.NEXT_PUBLIC_PADDLE_ENV === "sandbox" ? "sandbox" : "production";

export const isPaddleConfigured = Boolean(paddleClientToken);
