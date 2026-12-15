use std::io::{self,BufRead};
use gigachess::database::parse_movetext_to_moves2;
fn unhex(s:&str)->String{String::from_utf8((0..s.len()).step_by(2).map(|i|u8::from_str_radix(&s[i..i+2],16).unwrap()).collect()).unwrap()}
fn hex(s:&[u8])->String{s.iter().map(|b|format!("{b:02x}")).collect()}
fn main(){for line in io::stdin().lock().lines(){let line=line.unwrap();let (fen,text)=line.split_once('\t').unwrap();match parse_movetext_to_moves2(&unhex(fen),&unhex(text)){
Ok(bytes)=>println!("ok\t{}",hex(&bytes)),
Err(e)=>println!("err\t{}\t{}",e.ply,hex(e.token.as_bytes()))
}}}
