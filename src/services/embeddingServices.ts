// Turns text into a vector (384 numbers) using a small multilingual model
// that runs locally inside Node. No API key, no cost.

const MODEL_NAME = "Xenova/multilingual-e5-small";
export const EMBEDDING_DIMENSIONS = 384;

// minimal shape of what the model returns

type Extractor = (
  text: string,
  options: { pooling: "mean"; normalize: boolean },
) => Promise<{ data: ArrayLike<number> }>;

let extractorPromise: Promise<Extractor> | null = null;

const loadExtractor = async (): Promise<Extractor> => {
  // the library is ESM-only and this project is CommonJS, so we load it
  // with a dynamic import(), and only when the first request needs it
  const { pipeline } = await import("@huggingface/transformers");
  const createPipline = pipeline as unknown as (
    task: string,
    model: string,
    options: { dtype: string },
  ) => Promise<Extractor>;
  // q8 = smaller quantized model (~120MB) instead of the full one
  return createPipline("feature-extraction", MODEL_NAME, { dtype: "q8" });
};
// load the model once and reuse it for every request

const getExtractor = (): Promise<Extractor> => {
  if (!extractorPromise) {
    extractorPromise = loadExtractor().catch((err) => {
      extractorPromise = null;
      throw err;
    });
  }
  return extractorPromise;
};

const embed = async (text: string): Promise<number[]> => {
  const extractor = await getExtractor();
  const output = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(output.data);
};

// E5 models expect a prefix: "query: " for what the user types,
// "passage: " for the text stored in the database
export const embedQuery = (text: string): Promise<number[]> =>
  embed(`query: ${text}`);

export const embedPassage = (text: string): Promise<number[]> =>
  embed(`passage: ${text}`);

// pgvector reads vectors as text like "[0.1,0.2,0.3]"
export const toVectorLiteral = (vector: number[]): string =>
  `[${vector.join(",")}]`;

// load the model at server start so the first user doesn't wait
export const warmUpEmbeddingModel = async (): Promise<void> => {
  await embed("warm up");
};
