export const PROGRAM_ID = "GEbYRccRYLJfwkSwE84EjUTSDLMHQPXMBmYhexPo3aJ2";
export const PROGRAM_DATA = "FLMHxFephyMtdKiYuKYxZJinVvDZ9MyXqYg2ZvAYZjoB";

export const DEPLOY = {
  signature: "2WEM8wK17LzQaDz5WPwbvbTcwMv5ycFUWrNQWGfdhai1EihyfXdybLvjmrp1UPS8JLY9fGL12tgxZZipfJAk1DHk",
  explorer:
    "https://explorer.solana.com/tx/2WEM8wK17LzQaDz5WPwbvbTcwMv5ycFUWrNQWGfdhai1EihyfXdybLvjmrp1UPS8JLY9fGL12tgxZZipfJAk1DHk?cluster=devnet",
};

export type ProofStep = {
  label: string;
  signature: string;
  cluster: "devnet" | "er";
  explorer?: string;
  note?: string;
};

export const VERIFIED_PLAYER = "EcFAiGwARyDT333wzZjvfWpCzapb5yeo65v7pY1XftzQ";
export const VERIFIED_BINDER = "3qmr3tECmrDFaXRpUdNvwuiuXqanrUDxCLbT2hftDkyb";
export const VERIFIED_RECEIPT = {
  player: VERIFIED_PLAYER,
  inputCatalogId: 1,
  inputSerials: [1, 2, 3],
  inputCount: 3,
  oraclePriceSnapshot: "5777439635",
  computedTier: 1,
  outputCardId: 13,
  outputCatalogId: 3,
  outputName: "Slate Heron",
  timestamp: "1797850801",
};

export const VERIFIED_STEPS: ProofStep[] = [
  {
    label: "Deploy program",
    signature: DEPLOY.signature,
    cluster: "devnet",
    explorer: DEPLOY.explorer,
  },
  {
    label: "Initialize and seed starter binder",
    signature: "5AaxmvsGeLRhadkfJ9fovi6JqvZAtabt2cQakA8QW4qr2cpNCrtTXJfPSMjdVTHfAZ22Gqxc7JhbbjSv3h4sdtQA",
    cluster: "devnet",
    explorer:
      "https://explorer.solana.com/tx/5AaxmvsGeLRhadkfJ9fovi6JqvZAtabt2cQakA8QW4qr2cpNCrtTXJfPSMjdVTHfAZ22Gqxc7JhbbjSv3h4sdtQA?cluster=devnet",
  },
  {
    label: "Prepare receipt PDA",
    signature: "5MSTTfLmMWuvrJYbTfyGUB2k8sNkj4qHWZPxHxDQ6J3ycqwGcvZkyrNrPKxf1PdPDEXCXQg2qwcZGJYhLG1qxfJ2",
    cluster: "devnet",
    explorer:
      "https://explorer.solana.com/tx/5MSTTfLmMWuvrJYbTfyGUB2k8sNkj4qHWZPxHxDQ6J3ycqwGcvZkyrNrPKxf1PdPDEXCXQg2qwcZGJYhLG1qxfJ2?cluster=devnet",
  },
  {
    label: "Delegate binder to MagicBlock ER",
    signature: "MmeU6cJgmcKCBgcACP3xrzWbjqkLbLVVMaWeBRZRRb58SiQPHPMpQjDEcYUGHqAzAEnLYpTksfFiiSXSvS3Wi6K",
    cluster: "devnet",
    explorer:
      "https://explorer.solana.com/tx/MmeU6cJgmcKCBgcACP3xrzWbjqkLbLVVMaWeBRZRRb58SiQPHPMpQjDEcYUGHqAzAEnLYpTksfFiiSXSvS3Wi6K?cluster=devnet",
  },
  {
    label: "Delegate session PDA",
    signature: "2c8qZPHUwxDzwq9shkBuFyT9hb23HTrdByTSVGbFNaMRmCPynbzLpNwiza7q1AL2yJ7vHLEtNHgDM97VXo2Fun3T",
    cluster: "devnet",
    explorer:
      "https://explorer.solana.com/tx/2c8qZPHUwxDzwq9shkBuFyT9hb23HTrdByTSVGbFNaMRmCPynbzLpNwiza7q1AL2yJ7vHLEtNHgDM97VXo2Fun3T?cluster=devnet",
  },
  {
    label: "Delegate receipt PDA",
    signature: "3whyoYzu7dGRWJegNxkxLNbhJz4AVd5jK7ndSgXXnniBa7w19dmn1h4uB1dWsei9227diaE4ZGCHSQ2KBzF5Tsjf",
    cluster: "devnet",
    explorer:
      "https://explorer.solana.com/tx/3whyoYzu7dGRWJegNxkxLNbhJz4AVd5jK7ndSgXXnniBa7w19dmn1h4uB1dWsei9227diaE4ZGCHSQ2KBzF5Tsjf?cluster=devnet",
  },
  {
    label: "Rejected duplicate slot (error 6001)",
    signature: "5NoiqjRAhdi2Rf2P66PLw1cb6sJwrSU3EhgGA2GRXejednxbEor2pZNCecjSP1bUwQWhcFrC7NG8QsmsxYbUQhH7",
    cluster: "er",
    note: "Landed on the EU Ephemeral Rollup and failed with DuplicateSlot.",
  },
  {
    label: "Confirm trade-up, lock oracle snapshot, request VRF",
    signature: "2R4pDAquL2gTq4ZBp6EYQ3WMAxv9ebgwdzExkJm29VxnUAV9w1fmWGY6ySy5phUHpuxz8RW4x1vHPyJHPsihfKTF",
    cluster: "er",
    note: "ER transaction. Oracle price snapshot 5777439635 locked tier Uncommon.",
  },
  {
    label: "VRF callback fulfillment",
    signature: "QPA9MokdgGLYoHrmAGyJ9S5qyU9TzAiDcvyVnT3YJZjeqzGE8piT47SSc8QeAQTNZK83sGQJUsv5St4ComJCpPn",
    cluster: "er",
    note: "Burned three Harbor Finch duplicates and minted Slate Heron #013.",
  },
  {
    label: "Commit and undelegate on the ER",
    signature: "3d3zyyWFgyqntxUJgjLkZ5sxCAUmffBqBAtyxukqBAq7nbWD4ASwxdr8nht32v6p55QExm7rbTDagsX4NHHXztxW",
    cluster: "er",
  },
  {
    label: "Commit landed on Solana L1 devnet",
    signature: "3G4kH1yf6DMk7rKQJe5WSy3gnKBhaFkcX8AEVnpD5F8gVMocGCQyZYddMERGZodHzn71bPaG8itbtSwqX1uLJZvj",
    cluster: "devnet",
    explorer:
      "https://explorer.solana.com/tx/3G4kH1yf6DMk7rKQJe5WSy3gnKBhaFkcX8AEVnpD5F8gVMocGCQyZYddMERGZodHzn71bPaG8itbtSwqX1uLJZvj?cluster=devnet",
  },
];

export const SPOOF_REJECTION = {
  errorNumber: 2012,
  errorName: "ConstraintAddress",
  expectedIdentity: "DkwcmLBswbKbfAA9tUpbSDJLC3JuJyHF5o7Kv4yAAuhn",
  note: "A random signer calling callback_tradeup was rejected. The VRF identity PDA must sign.",
};
