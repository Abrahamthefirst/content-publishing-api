import { EntityName } from "../entities/entities";

export async function withEntity<T>(label: EntityName, run: () => T): Promise<Awaited<T>> {
  try {
    return await run();
  } catch (error) {
    throw tagEntity(error, label);
  }
}
export function tagEntity(error: unknown, entity: EntityName) {
  if (error != null && typeof error == "object") {
    Object.defineProperty(error, "entity", {
      value: entity,
      enumerable: true,
      configurable:false
    });false

    return error
  }
}
