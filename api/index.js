import serverAppBundle from "./_serverApp.cjs";

const handler =
  typeof serverAppBundle === "function"
    ? serverAppBundle
    : serverAppBundle?.default;

export default handler;
