#[cfg(test)]
mod tests;

#[cfg(feature = "parallel")]
pub use wasm_bindgen_rayon::init_thread_pool;

use gifski::{progress::NoProgress, Collector, Error, Repeat, Settings, Writer};
use imgref::ImgVec;
use rgb::FromSlice;
use wasm_bindgen::prelude::*;

/// Encodes one animation. The JS code checks the input and turns durations into timestamps.
#[wasm_bindgen]
pub struct GifEncoder {
    pipeline: Option<(Collector, Writer)>,
    width: usize,
    height: usize,
    frame_count: usize,
}

#[wasm_bindgen]
impl GifEncoder {
    /// `repeat` is the number of repeats after the first play. Leave it out to loop forever.
    #[wasm_bindgen(constructor)]
    pub fn new(
        width: u32,
        height: u32,
        quality: u8,
        repeat: Option<u16>,
        resize_width: Option<u32>,
        resize_height: Option<u32>,
    ) -> Result<GifEncoder, JsError> {
        #[cfg(feature = "debug")]
        console_error_panic_hook::set_once();

        let settings = Settings {
            width: resize_width,
            height: resize_height,
            quality,
            fast: false,
            repeat: repeat.map_or(Repeat::Infinite, Repeat::Finite),
        };
        Self::create(width, height, settings).map_err(js_error)
    }

    /// `timestamp` is in seconds. If the first one isn't 0, gifski uses it as the duration of the last frame.
    pub fn add_frame(&mut self, rgba: &[u8], timestamp: f64) -> Result<(), JsError> {
        self.add(rgba, timestamp).map_err(js_error)
    }

    pub fn finish(&mut self) -> Result<Vec<u8>, JsError> {
        self.encode().map_err(js_error)
    }
}

impl GifEncoder {
    fn create(width: u32, height: u32, settings: Settings) -> Result<Self, Error> {
        Ok(Self {
            pipeline: Some(gifski::new(settings)?),
            width: width as usize,
            height: height as usize,
            frame_count: 0,
        })
    }

    fn add(&mut self, rgba: &[u8], timestamp: f64) -> Result<(), Error> {
        if rgba.len() != self.width * self.height * 4 {
            return Err(Error::WrongSize(format!(
                "Frame {} has {} bytes instead of {}",
                self.frame_count,
                rgba.len(),
                self.width * self.height * 4
            )));
        }
        let (collector, _) = self.pipeline.as_ref().ok_or(Error::Aborted)?;
        let image = ImgVec::new(rgba.as_rgba().to_vec(), self.width, self.height);
        collector.add_frame_rgba(self.frame_count, image, timestamp)?;
        self.frame_count += 1;
        Ok(())
    }

    fn encode(&mut self) -> Result<Vec<u8>, Error> {
        let (collector, writer) = self.pipeline.take().ok_or(Error::Aborted)?;
        // Tells the writer that there are no more frames
        drop(collector);
        let mut gif = Vec::new();
        writer.write(&mut gif, &mut NoProgress {})?;
        Ok(gif)
    }
}

fn js_error(error: Error) -> JsError {
    JsError::new(&error.to_string())
}
