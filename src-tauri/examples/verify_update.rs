use base64::{engine::general_purpose::STANDARD, Engine};
use minisign_verify::{PublicKey, Signature};
use serde_json::Value;
use std::{fs, path::Path};

fn decode(value: &Value) -> String {
    String::from_utf8(STANDARD.decode(value.as_str().unwrap()).unwrap()).unwrap()
}

fn main() {
    let config: Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
    let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("target/release/bundle/nsis");
    let manifest: Value =
        serde_json::from_slice(&fs::read(folder.join("latest.json")).unwrap()).unwrap();
    let platform = &manifest["platforms"]["windows-x86_64"];
    let version = manifest["version"].as_str().unwrap();
    let file = format!("Margin_{version}_x64-setup.exe");
    assert_eq!(
        platform["url"],
        format!("https://github.com/mipsofc/margin/releases/download/v{version}/{file}")
    );
    let public = PublicKey::decode(&decode(&config["plugins"]["updater"]["pubkey"])).unwrap();
    let signature = Signature::decode(&decode(&platform["signature"])).unwrap();
    public
        .verify(&fs::read(folder.join(file)).unwrap(), &signature, true)
        .unwrap();
    let expected = format!("version:{version}");
    assert!(signature
        .trusted_comment()
        .split('\t')
        .any(|field| field == expected));
    println!("Verified signed Margin {version} update");
}
