export interface IUnitOfWork<Tx> {
  run<R>(work: (tx: Tx) => Promise<R>): Promise<R>
}
