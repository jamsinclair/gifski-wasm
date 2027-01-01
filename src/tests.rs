use crate::GifEncoder;
use gifski::{Error, Repeat, Settings};

fn encoder(width: u32, height: u32, repeat: Repeat) -> GifEncoder {
    let settings = Settings {
        quality: 80,
        repeat,
        ..Settings::default()
    };
    GifEncoder::create(width, height, settings).unwrap()
}

fn frame(width: usize, height: usize, color: u8) -> Vec<u8> {
    [color, color, color, 255].repeat(width * height)
}

#[test]
fn encodes_frames() {
    let mut encoder = encoder(2, 2, Repeat::Infinite);
    encoder.add(&frame(2, 2, 0), 0.1).unwrap();
    encoder.add(&frame(2, 2, 255), 0.2).unwrap();
    let gif = encoder.encode().unwrap();
    assert_eq!(&gif[0..6], b"GIF89a");
}

#[test]
fn encodes_more_frames_than_the_native_queue_holds() {
    let mut encoder = encoder(2, 2, Repeat::Infinite);
    for n in 0..30 {
        encoder
            .add(&frame(2, 2, n * 8), f64::from(n + 1) / 10.)
            .unwrap();
    }
    assert!(encoder.encode().is_ok());
}

#[test]
fn encodes_one_frame() {
    let mut encoder = encoder(2, 2, Repeat::Finite(0));
    encoder.add(&frame(2, 2, 9), 0.1).unwrap();
    assert!(encoder.encode().is_ok());
}

#[test]
fn rejects_a_frame_with_the_wrong_size() {
    let mut encoder = encoder(2, 2, Repeat::Infinite);
    let result = encoder.add(&frame(2, 1, 0), 0.1);
    assert!(matches!(result, Err(Error::WrongSize(_))));
}

#[test]
fn rejects_an_animation_without_frames() {
    let result = encoder(2, 2, Repeat::Infinite).encode();
    assert!(matches!(result, Err(Error::NoFrames)));
}

#[test]
fn cannot_finish_twice() {
    let mut encoder = encoder(2, 2, Repeat::Infinite);
    encoder.add(&frame(2, 2, 0), 0.1).unwrap();
    encoder.encode().unwrap();
    assert!(encoder.encode().is_err());
}
