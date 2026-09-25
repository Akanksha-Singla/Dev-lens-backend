import "dotenv/config";

import { generateAnswer } from "../services/llm.service";

async function testLLM() {
    const question = "Where is authentication implemented?";

    const context = `
File: src/server.js
Lines: 1-27

const server = new ApolloServer({
  typeDefs,
  resolvers: userResolver,
  context: ({ req }) => {
    const { authorization } = req.headers;

    if (authorization) {
      const { userId } = jwt.verify(
        authorization,
        process.env.SECRET_KEY
      );

      return { userId };
    }
  },
});

File: src/resolvers/userResolver.js
Lines: 101-150

const isMatch = await bcrypt.compare(
  password,
  user.password
);

const token = jwt.sign(
  { userId: user.id },
  secret_key,
  { expiresIn: "7d" }
);

return { token, user };
`;

    const answer = await generateAnswer(
        question,
        context
    );

    console.log("\nQuestion:");
    console.log(question);

    console.log("\nAnswer:");
    console.log(answer);
}

testLLM().catch((error) => {
    console.error("LLM test failed:", error);
    process.exit(1);
});