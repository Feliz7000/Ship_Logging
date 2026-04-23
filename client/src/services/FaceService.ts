import * as faceapi from 'face-api.js';

export class FaceService {
  private static instance: FaceService;
  private isLoaded: boolean = false;
  private referenceDescriptor: Float32Array | null = null;

  private constructor() {}

  public static getInstance(): FaceService {
    if (!FaceService.instance) {
      FaceService.instance = new FaceService();
    }
    return FaceService.instance;
  }

  public async loadModels() {
    if (this.isLoaded) return;
    const MODEL_URL = '/models';
    console.log("Starting model load from:", MODEL_URL);
    try {
      await Promise.all([
        faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      ]);
      this.isLoaded = true;
      console.log("SENTINEL-X Biometric Models Loaded.");
    } catch (error) {
      console.error("CRITICAL: Biometric model loading failed.", error);
      throw error;
    }
  }

  public async setReferenceImage(imageUrl: string) {
    if (!this.isLoaded) await this.loadModels();
    
    const img = await faceapi.fetchImage(imageUrl);
    const detection = await faceapi.detectSingleFace(img)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (detection) {
      this.referenceDescriptor = detection.descriptor;
      console.log("Reference embedding captured.");
      return true;
    }
    return false;
  }

  public async verifyFace(videoElement: HTMLVideoElement): Promise<{ success: boolean; distance: number }> {
    if (!this.isLoaded || !this.referenceDescriptor) {
      return { success: false, distance: 1.0 };
    }

    const detection = await faceapi.detectSingleFace(
      videoElement,
      new faceapi.TinyFaceDetectorOptions()
    ).withFaceLandmarks().withFaceDescriptor();

    if (!detection) {
      return { success: false, distance: 1.0 };
    }

    const distance = faceapi.euclideanDistance(this.referenceDescriptor, detection.descriptor);
    
    // Defence-grade threshold is usually 0.45 - 0.6
    // Lower means stricter.
    return {
      success: distance < 0.55,
      distance
    };
  }
}
