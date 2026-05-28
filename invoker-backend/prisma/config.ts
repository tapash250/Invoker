import path from 'node:path';

export default {
  earlyAccess: true,
  schema: {
    kind: 'single',
    filePath: path.join(__dirname, 'schema.prisma'),
  },
};
