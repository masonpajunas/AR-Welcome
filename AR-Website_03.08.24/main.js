import { GLTFLoader } from "../build/GLTFLoader.js";
import { DRACOLoader } from "../build/DRACOLoader.js";
import { RGBELoader } from "../build/RGBELoader.js";

const THREE = window.MINDAR.IMAGE.THREE;

const b2Element = document.querySelector(".button.is--2");
const wrapElement = document.querySelector(".intro_wrapper");

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("/draco/");
dracoLoader.preload();

const loadGLTF = (path) => {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);
    loader.load(
      path,
      (gltf) => {
        resolve(gltf);
      },
      null,
      reject
    );
  });
};

document.addEventListener("DOMContentLoaded", () => {
  let buttonClicked = false;

  document
    .getElementById("startARButton")
    .addEventListener("click", async () => {
      if (buttonClicked) {
        console.log("Button already clicked. Ignoring additional clicks.");
        return;
      }

      buttonClicked = true;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });

        await startAR(stream);
        wrapElement.classList.add("hide");
        b2Element.classList.remove("hidden");
      } catch (error) {
        console.error("Error accessing camera:", error);
        alert(
          "Unable to access the camera. Please check your permissions and try again."
        );
      }
    });
});

const startAR = async (stream) => {
  const mindarThree = new window.MINDAR.IMAGE.MindARThree({
    container: document.body,
    imageTargetSrc: "/targets/tracker.mind",
    uiLoading: "#loading",
    filterMinCF: 0.00001,
  });
  const { renderer, scene, camera } = mindarThree;
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = 0.75;

  // Load and set HDR environment map
  const hdrLoader = new RGBELoader();
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envMap = await new Promise((resolve, reject) => {
    hdrLoader.load(
      "hdr/brown_photostudio_02_1k.hdr",
      (hdrTexture) => {
        const envMap = pmremGenerator.fromEquirectangular(hdrTexture).texture;
        pmremGenerator.dispose();
        resolve(envMap);
      },
      undefined,
      reject
    );
  });
  scene.environment = envMap;

  const gltfModel1 = await loadGLTF("/model/globe-v01/globe-v1.gltf");
  gltfModel1.scene.scale.set(4.8, 4.8, 4.8);
  gltfModel1.scene.position.set(0, 0, 0);
  gltfModel1.scene.rotation.set(1.5, 0, 0);

  const anchor = mindarThree.addAnchor(0);
  anchor.group.add(gltfModel1.scene);

  let isTargetFound = false;

  anchor.onTargetFound = () => {
    isTargetFound = true;
    document.querySelector(".direction_wrapper").classList.add("hide");
  };

  anchor.onTargetLost = () => {
    isTargetFound = false;
    document.querySelector(".direction_wrapper").classList.remove("hide");
  };

  const mixer = new THREE.AnimationMixer(gltfModel1.scene);
  const action = mixer.clipAction(gltfModel1.animations[0]);
  action.play();

  const clock = new THREE.Clock();

  await mindarThree.start();
  renderer.setAnimationLoop(() => {
    const delta = clock.getDelta();

    if (isTargetFound) {
      mixer.update(delta);
      renderer.render(scene, camera);
    }
  });
};

document.querySelector(".button.is--1").addEventListener("click", function () {
  this.classList.add("hide");

  setTimeout(() => {
    const elementsToHide = [".p1", ".p2", ".intro_container"];
    elementsToHide.forEach((element) => {
      document.querySelector(element).classList.add("hide");
    });
  }, 500);

  setTimeout(() => {
    document.querySelector(".p3").classList.remove("hide");
  }, 700);
});

window.addEventListener("load", () => {
  const backgroundVideo = document.querySelector(".background");
  const introContainer = document.querySelector(".intro_container");

  function fadeInElement(element) {
    element.style.opacity = 1;
  }

  if (backgroundVideo.readyState >= 4) {
    fadeInElement(backgroundVideo);
  } else {
    backgroundVideo.addEventListener("canplaythrough", () =>
      fadeInElement(backgroundVideo)
    );
  }

  backgroundVideo.addEventListener("transitionend", () =>
    fadeInElement(introContainer)
  );
});
