import "./game.css";
import {
  Canvas,
  PencilBrush,
  Rect,
  Circle,
  FabricObject,
  Triangle,
  Line,
  loadSVGFromString,
  Group,
} from "fabric";
import { EraserBrush } from "@erase2d/fabric";
import { useEffect, useRef, useState } from "react";
import { createRoot } from 'react-dom/client';
import Settings from "./settings";
import {
  Square,
  Circle as CircleIcon,
  Triangle as TriangleIcon,
  Minus,
  Pencil,
  Eraser,
  Hexagon,
  Paintbrush,
  PaintBucket,
  Trash2,
  MousePointer2,
  Undo2,
  Redo2,
  Maximize,
} from "lucide-react";
import { useOutline } from "./hooks/useOutline";
import { useInit } from "./hooks/useInit";
import { useTwist } from "./hooks/useTwist";

// ==========================================
// FIX 1: TypeScript Module Augmentation
// ==========================================
declare module 'fabric' {
  interface FabricObject {
    erasable?: boolean | 'deep';
    isTraceOutline?: boolean;
  }
  interface SerializedObjectProps {
    erasable?: boolean | 'deep';
    isTraceOutline?: boolean;
  }
}

// ==========================================
// FIX 2: Register Global Serialized Properties
// ==========================================
FabricObject.customProperties = ['isTraceOutline', 'selectable', 'evented', 'erasable'];

export const Game = () => {
  // canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvas, setCanvas] = useState<Canvas | null>(null);
  const fabricRef = useRef<Canvas | null>(null);

  // zoom, pan, rotation
  const [rotation, setRotation] = useState(0);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const isPanningRef = useRef(false);
  const isDragActiveRef = useRef(false);

  // tools
  const [isErasing, setIsErasing] = useState(false);
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [pencilWidth, setPencilWidth] = useState(10);
  const [eraserWidth, setEraserWidth] = useState(10);
  const [pencilColor, setPencilColor] = useState("#000000");
  const selectedToolRef = useRef<string | null>(null);
  const shapeRef = useRef<any>(null);

  // undo, redo state and stacks
  const undoStack = useRef<string[]>([]);
  const redoStack = useRef<string[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const isHistoryProcessing = useRef(false);

  // modes
  const [isDrawingMode, setIsDrawingMode] = useState(false);

  // other
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const { submitOutline, isOutlineSubmitting } = useOutline();
  const { data: initData } = useInit();
  const { submitTwist, isTwistSubmitting } = useTwist();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const isSubmitting = isOutlineSubmitting || isTwistSubmitting;

  // Track selected active canvas item info
  const [shapeDropdownOpen, setShapeDropdownOpen] = useState(false);
  const [activeObject, setActiveObject] = useState<{
    width: number;
    height: number;
    diameter?: number;
    stroke: string;
    fill: string | null;
  } | null>(null);

  // Toggle Dialog boxes inside inspector
  const [activePopover, setActivePopover] = useState<'stroke' | 'fill' | null>(null);

  const updateUndoRedoStates = () => {
    setCanUndo(undoStack.current.length > 1);
    setCanRedo(redoStack.current.length > 0);
  };

  useEffect(() => {
    if (canvasRef.current) {
      FabricObject.prototype.erasable = true;
      FabricObject.prototype.selectable = false;

      const initCanvas = new Canvas(canvasRef.current, {
        width: 600,
        height: 600,
        skipOffscreen: false,
      });

      initCanvas.perPixelTargetFind = true;
      initCanvas.targetFindTolerance = 4;

      const brush = new PencilBrush(initCanvas);
      brush.width = 10;
      brush.color = "#000000";
      initCanvas.freeDrawingBrush = brush;
      initCanvas.renderAll();

      fabricRef.current = initCanvas;
      setCanvas(initCanvas);

      undoStack.current = [JSON.stringify(initCanvas.toJSON())];
      updateUndoRedoStates();

      return () => {
        initCanvas.dispose();
        fabricRef.current = null;
        setCanvas(null);
      };
    }
  }, []);

  useEffect(() => {
    if (initData?.hasOutline && initData.outlineData && fabricRef.current) {
      const loadInitialOutline = async () => {
        const canvasInstance = fabricRef.current!;
       
        await canvasInstance.loadFromJSON(initData.outlineData);
       
        const objects = canvasInstance.getObjects();
       
        objects.forEach((obj) => {
          obj.set({
            selectable: false,
            evented: false,
            erasable: false,
            isTraceOutline: true,
          });
        });

        const outlineGroup = new Group(objects, {
            selectable: false,
            evented: false, 
            erasable: false, 
            isTraceOutline: true,
        });

        canvasInstance.clear();
        canvasInstance.add(outlineGroup);
        canvasInstance.renderAll();
       
        undoStack.current = [JSON.stringify(canvasInstance.toJSON())];
        updateUndoRedoStates();
      };

      loadInitialOutline();
    }
  }, [initData]);

  const addRectangle = () => {
    setSelectedTool("rectangle");
    selectedToolRef.current = "rectangle";
    setShapeDropdownOpen(false);
    lockObjectsForDrawing();
  };

  const addCircle = () => {
    setSelectedTool("circle");
    selectedToolRef.current = "circle";
    setShapeDropdownOpen(false);
    lockObjectsForDrawing();
  };

  const addTriangle = () => {
    setSelectedTool("triangle");
    selectedToolRef.current = "triangle";
    setShapeDropdownOpen(false);
    lockObjectsForDrawing();
  };

  const addLine = () => {
    setSelectedTool("line");
    selectedToolRef.current = "line";
    setShapeDropdownOpen(false);
    lockObjectsForDrawing();
  };

  const drawPencil = () => {
    setSelectedTool(null);
    selectedToolRef.current = null;
    if (fabricRef.current) {
      const brush = new PencilBrush(fabricRef.current);
      brush.width = pencilWidth;
      brush.color = pencilColor;
      fabricRef.current.freeDrawingBrush = brush;
      fabricRef.current.freeDrawingCursor = buildBrushCursor(
        pencilWidth,
        false
      );
      lockObjectsForDrawing(true, false);
    }
  };

  const useEraser = () => {
    setSelectedTool(null);
    selectedToolRef.current = null;
    if (fabricRef.current) {
      const eraser = new EraserBrush(fabricRef.current);
      eraser.width = eraserWidth;
      fabricRef.current.freeDrawingBrush = eraser;
      fabricRef.current.freeDrawingCursor = buildBrushCursor(eraserWidth, true);
      lockObjectsForDrawing(false, true);
    }
  };

  const changePencilWidth = (width: number) => {
    setPencilWidth(width);
    if (fabricRef.current && fabricRef.current.isDrawingMode && !isErasing) {
      if (fabricRef.current.freeDrawingBrush) {
        fabricRef.current.freeDrawingBrush.width = width;
      }
      fabricRef.current.freeDrawingCursor = buildBrushCursor(width, false);
    }
  };

  const changeEraserWidth = (width: number) => {
    setEraserWidth(width);
    if (fabricRef.current && fabricRef.current.isDrawingMode && isErasing) {
      if (fabricRef.current.freeDrawingBrush) {
        fabricRef.current.freeDrawingBrush.width = width;
      }
      fabricRef.current.freeDrawingCursor = buildBrushCursor(width, true);
    }
  };

  const changePencilColor = (color: string) => {
    setPencilColor(color);
    if (fabricRef.current && fabricRef.current.isDrawingMode && !isErasing) {
      if (fabricRef.current.freeDrawingBrush) {
        fabricRef.current.freeDrawingBrush.color = color;
      }
      fabricRef.current.renderAll();
    }
  };

  const buildBrushCursor = (size: number, isEraser: boolean) => {
    const s = Math.max(size, 4);
    const half = s / 2;
    const shape = isEraser
      ? `<rect x="1" y="1" width="${s - 2}" height="${
          s - 2
        }" fill="white" stroke="black" stroke-width="1.5"/>`
      : `<circle cx="${half}" cy="${half}" r="${
          half - 1
        }" fill="none" stroke="black" stroke-width="1.5"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}">${shape}</svg>`;
    return `url("data:image/svg+xml;base64,${btoa(
      svg
    )}") ${half} ${half}, auto`;
  };

  const enableSelection = () => {
    setSelectedTool(null);
    selectedToolRef.current = null;
    setIsDrawingMode(false);
    setIsErasing(false);
    if (fabricRef.current) {
      fabricRef.current.isDrawingMode = false;
      fabricRef.current.selection = true;
      fabricRef.current.skipTargetFind = false;
      fabricRef.current.getObjects().forEach((obj) => {
        if (!obj.isTraceOutline) {
          obj.set({ selectable: true, evented: true });
          obj.setCoords();
        }
      });
      fabricRef.current.discardActiveObject();
      fabricRef.current.renderAll();
    }
  };

  const lockObjectsForDrawing = (isDrawing = false, isErasing = false) => {
    if (fabricRef.current) {
      fabricRef.current.isDrawingMode = !!isDrawing || !!isErasing;
      fabricRef.current.selection = false;
      fabricRef.current.skipTargetFind = false; // Must be false for eraser to detect targets
      fabricRef.current.discardActiveObject();

      fabricRef.current.getObjects().forEach((obj) => {
        if (obj.isTraceOutline) {
          // Outline is non-erasable, non-selectable, non-evented (eraser ignores it)
          obj.set({ 
            selectable: false, 
            evented: false, 
            erasable: false 
          });
        } else {
          // User paths are erasable and evented (eraser targets them)
          obj.set({ 
            selectable: false, 
            evented: true, 
            objectCaching: false 
          });
        }
      });

      setIsDrawingMode(!!isDrawing);
      setIsErasing(!!isErasing);
      fabricRef.current.renderAll();
    }
  };

  const saveHistory = (c: Canvas | null) => {
    if (!c || isHistoryProcessing.current) return;
   
    const currentState = JSON.stringify(c.toJSON());
    const lastState = undoStack.current[undoStack.current.length - 1];
    
    if (currentState === lastState) {
      return;
    }
   
    undoStack.current.push(currentState);
    redoStack.current = [];
    updateUndoRedoStates();
  };

  const handleUndo = async () => {
    if (!fabricRef.current || undoStack.current.length <= 1) return;

    isHistoryProcessing.current = true;
    const currentState = undoStack.current.pop();
    if (currentState) {
      redoStack.current.push(currentState);
    }

    const previousState = undoStack.current[undoStack.current.length - 1];
    await fabricRef.current.loadFromJSON(JSON.parse(previousState));
    fabricRef.current.renderAll();
    isHistoryProcessing.current = false;
    updateUndoRedoStates();
  };

  const handleRedo = async () => {
    if (!fabricRef.current || redoStack.current.length === 0) return;

    isHistoryProcessing.current = true;
    const nextState = redoStack.current.pop();
    if (nextState) {
      undoStack.current.push(nextState);
    }

    await fabricRef.current.loadFromJSON(JSON.parse(nextState!));
    fabricRef.current.renderAll();
    isHistoryProcessing.current = false;
    updateUndoRedoStates();
  };

  const handleMouseDown = (e: any) => {
    if (!fabricRef.current || (e.target && e.target.isTraceOutline)) return;

    const startX = e.scenePoint.x;
    const startY = e.scenePoint.y;

    if (e.e.altKey) {
      isPanningRef.current = true;
      fabricRef.current.defaultCursor = "grabbing";
      fabricRef.current.setCursor("grabbing");
      lastPosRef.current = { x: e.e.clientX, y: e.e.clientY };
      return;
    }

    if (selectedToolRef.current) {
      fabricRef.current.isDrawingMode = false;
      setIsDrawingMode(false);
      setIsErasing(false);

      let newShape: FabricObject | null = null;

      switch (selectedToolRef.current) {
        case "rectangle":
          newShape = new Rect({
            top: startY,
            left: startX,
            width: 1,
            height: 1,
            fill: "transparent",
            stroke: "#000000",
            strokeWidth: 2,
            erasable: true,
            objectCaching: false,
            selectable: true,
            originX: "left",
            originY: "top",
          });
          break;
        case "circle":
          newShape = new Circle({
            top: startY,
            left: startX,
            radius: 1,
            fill: "transparent",
            stroke: "#000000",
            strokeWidth: 2,
            erasable: true,
            objectCaching: false,
            selectable: true,
            originX: "left",
            originY: "top",
          });
          break;
        case "triangle":
          newShape = new Triangle({
            top: startY,
            left: startX,
            width: 1,
            height: 1,
            fill: "transparent",
            stroke: "#000000",
            strokeWidth: 2,
            erasable: true,
            objectCaching: false,
            selectable: true,
            originX: "left",
            originY: "top",
          });
          break;
        case "line":
          newShape = new Line([startX, startY, startX, startY], {
            stroke: "#000000",
            strokeWidth: 2,
            erasable: true,
            objectCaching: false,
            selectable: true,
          });
          break;
        default:
          break;
      }

      if (newShape) {
        fabricRef.current.add(newShape);
        shapeRef.current = {
          type: selectedToolRef.current,
          value: newShape,
          startX,
          startY,
        };
      }
      fabricRef.current.renderAll();
    }

    isDragActiveRef.current = true;
  };

  const handleMouseMove = (e: any) => {
    if (isPanningRef.current && fabricRef.current) {
      const vpt = fabricRef.current.viewportTransform;
      const { x: lastPosX, y: lastPosY } = lastPosRef.current || {
        x: e.e.clientX,
        y: e.e.clientY,
      };
      vpt[4] += e.e.clientX - lastPosX;
      vpt[5] += e.e.clientY - lastPosY;
      fabricRef.current.requestRenderAll();
      lastPosRef.current = { x: e.e.clientX, y: e.e.clientY };
      return;
    }

    if (!fabricRef.current || !isDragActiveRef.current || !shapeRef.current)
      return;

    const currentX = e.scenePoint.x;
    const currentY = e.scenePoint.y;
    const { type, value, startX, startY } = shapeRef.current;

    switch (type) {
      case "rectangle":
      case "triangle":
        value.set({
          width: Math.abs(currentX - startX),
          height: Math.abs(currentY - startY),
          left: Math.min(startX, currentX),
          top: Math.min(startY, currentY),
        });
        break;
      case "circle": {
        const w = Math.abs(currentX - startX);
        const h = Math.abs(currentY - startY);
        value.set({
          radius: Math.max(w, h) / 2,
          left: Math.min(startX, currentX),
          top: Math.min(startY, currentY),
        });
        break;
      }
      case "line":
        value.set({
          x2: currentX,
          y2: currentY,
        });
        break;
      default:
        break;
    }

    value.setCoords();
    fabricRef.current.renderAll();
  };

  const handleMouseUp = () => {
    if (isPanningRef.current && fabricRef.current) {
      fabricRef.current.setViewportTransform(
        fabricRef.current.viewportTransform
      );
      fabricRef.current.getObjects().forEach((obj) => {
        if (!obj.isTraceOutline) obj.setCoords();
      });
      isPanningRef.current = false;
      fabricRef.current.defaultCursor = "default";
      fabricRef.current.setCursor("default");
      return;
    }

    if (fabricRef.current && isDragActiveRef.current) {
      enforceOutlineOnTop();
      if (shapeRef.current) {
        saveHistory(fabricRef.current);
      }
    }

    isDragActiveRef.current = false;
    shapeRef.current = null;
  };

  const handleWheel = (opt: any) => {
    if (!fabricRef.current) return;
    const delta = opt.e.deltaY;
    let zoom = fabricRef.current.getZoom();
    zoom *= 0.999 ** delta;
    if (zoom > 5) zoom = 5;
    if (zoom < 0.2) zoom = 0.2;
    fabricRef.current.zoomToPoint({ x: opt.e.offsetX, y: opt.e.offsetY }, zoom);
    fabricRef.current.requestRenderAll();
    opt.e.preventDefault();
    opt.e.stopPropagation();
  };

  const handleCanvasAction = () => {
    if (!isDragActiveRef.current && fabricRef.current) {
      saveHistory(fabricRef.current);
    }
  };

  const isObjectFullyErased = (obj: FabricObject) => {
    try {
      const tempCanvas = obj.toCanvasElement();
      const ctx = tempCanvas.getContext("2d");
      if (!ctx) return false;
      const { data } = ctx.getImageData(
        0,
        0,
        tempCanvas.width,
        tempCanvas.height
      );
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 0) return false;
      }
      return true;
    } catch {
      return false;
    }
  };

  const enforceOutlineOnTop = () => {
    if (!fabricRef.current) return;
   
    const objects = fabricRef.current.getObjects();
    const outlineObjects = objects.filter((obj) => obj.isTraceOutline);
   
    if (outlineObjects.length > 0) {
      outlineObjects.forEach(obj => {
        fabricRef.current?.bringObjectToFront(obj);
      });
      fabricRef.current.renderAll();
    }
  };

  const handleClear = () => {
    if (fabricRef.current) {
      const objects = fabricRef.current.getObjects();
      for (let i = objects.length - 1; i >= 0; i--) {
        if (!objects[i].isTraceOutline) {
          fabricRef.current.remove(objects[i]);
        }
      }
      saveHistory(fabricRef.current);
      fabricRef.current.renderAll();
    }
  };

  const resetView = () => {
    setRotation(0);
    if (fabricRef.current) {
      fabricRef.current.setZoom(1);
      fabricRef.current.setViewportTransform([1, 0, 0, 1, 0, 0]);
      fabricRef.current.requestRenderAll();
    }
  };

  const handleSubmit = async () => {
    if (!fabricRef.current) return;
   
    const canvas = fabricRef.current;
    const objects = canvas.getObjects();
    const outline = objects.find(o => o.isTraceOutline);
    
    if (outline) {
        canvas.bringObjectToFront(outline);
    }
   
    canvas.getObjects().forEach(obj => {
        if (!obj.isTraceOutline && obj.type === 'path' && (obj as any).path?.length < 2) {
            canvas.remove(obj);
        }
    });

    try {
        const canvasJSON = JSON.stringify(canvas.toJSON());
        const originalBgColor = canvas.backgroundColor;

        canvas.backgroundColor = '#ffffff';
        canvas.renderAll();

        const thumbnailBase64 = canvas.toDataURL({
            format: 'jpeg',
            quality: 0.6,
            multiplier: 0.5
        });

        canvas.backgroundColor = originalBgColor;
        canvas.renderAll();
       
        if (canvasJSON.length < 500) {
           setErrorMsg("Your drawing is too simple!");
           return;
        }

        if (initData?.hasOutline) {
            const result = await submitTwist({ json: canvasJSON, image: thumbnailBase64 }, initData.outlineId);
            if (result.success) setIsSubmitted(true);
            else setErrorMsg("Failed: " + result.message);
        } else {
            const result = await submitOutline(canvasJSON);
            if (result.success) setIsSubmitted(true);
            else setErrorMsg("Failed: " + result.message);
        }
    } catch (e) {
        setErrorMsg("Submission failed: Invalid drawing format.");
    }
};

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") enableSelection();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
  if (!canvas) return;

  const updateInspector = () => {
    const active = canvas.getActiveObject();
    if (active) {
      // Safely handle the stroke value
      let currentStroke = '#000000';
      if (typeof active.stroke === 'string') {
        currentStroke = active.stroke;
      }

      // Safely handle the fill value
      let currentFill: string | null = null;
      if (typeof active.fill === 'string') {
        currentFill = active.fill === 'transparent' ? null : active.fill;
      }

      // Read values based on the specific shape type
      if (active.type === 'circle') {
        // cast to any or fabric.Circle to bypass strict TypeScript checks on radius
        const circleRadius = (active as any).radius || 0;
        const computedDiameter = Math.round(circleRadius * 2 * (active.scaleX || 1));
        
        setActiveObject({
          width: computedDiameter,  // keep for safety fallback
          height: computedDiameter, // keep for safety fallback
          diameter: computedDiameter,
          stroke: currentStroke,
          fill: currentFill
        });
      } else {
        setActiveObject({
          width: Math.round((active.width || 0) * (active.scaleX || 1)),
          height: Math.round((active.height || 0) * (active.scaleY || 1)),
          diameter: undefined, // Clear diameter out for non-circle elements
          stroke: currentStroke,
          fill: currentFill
        });
      }
    } else {
      setActiveObject(null);
      setActivePopover(null);
    }
  };

  canvas.on('selection:created', updateInspector);
  canvas.on('selection:updated', updateInspector);
  canvas.on('selection:cleared', () => {
    setActiveObject(null);
    setActivePopover(null);
  });
  canvas.on('object:scaling', updateInspector);
  canvas.on('object:modified', updateInspector);
  
  return () => {
    canvas.off('selection:created', updateInspector);
    canvas.off('selection:updated', updateInspector);
    canvas.off('selection:cleared', updateInspector);
    canvas.off('object:scaling', updateInspector);
    canvas.off('object:modified', updateInspector);
  };
}, [canvas]);

const handleDimensionChange = (dimension: 'width' | 'height' | 'diameter', val: number) => {
    if (!canvas || !val || val <= 0) return;
    const active = canvas.getActiveObject();
    if (active) {
      if (dimension === 'diameter' && active.type === 'circle') {
        // Diameter scales the internal circle radius and flattens transformations
        active.set({ 
          radius: val / 2, 
          scaleX: 1, 
          scaleY: 1 
        });
      } else if (dimension === 'width') {
        active.set({ width: val, scaleX: 1 });
      } else if (dimension === 'height') {
        // For standard lines, height modifies the actual thickness
        if (active.type === 'line') {
          active.set({ strokeWidth: val });
        } else {
          active.set({ height: val, scaleY: 1 });
        }
      }
      
      active.setCoords(); // Recalculates selection bounding box coordinates
      canvas.requestRenderAll();
      
      setActiveObject(prev => {
        if (!prev) return null;
        if (dimension === 'diameter') {
          return { ...prev, diameter: val, width: val, height: val };
        }
        return { ...prev, [dimension]: val };
      });
      
      saveHistory(fabricRef.current);
    }
  };

  const handleDeleteSelected = () => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active) {
      canvas.remove(active);
      canvas.discardActiveObject();
      canvas.requestRenderAll();
      saveHistory(fabricRef.current);
    }
  };

  const handleStrokeColorChange = (color: string) => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active) {
      active.set('stroke', color);
      canvas.requestRenderAll();
      setActiveObject(prev => prev ? { ...prev, stroke: color } : null);
    }
  };

  const handleFillColorChange = (color: string, isTransparent = false) => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active) {
      const fillValue = isTransparent ? 'transparent' : color;
      active.set('fill', fillValue);
      canvas.requestRenderAll();
      setActiveObject(prev => prev ? { ...prev, fill: isTransparent ? null : color } : null);
    }
  };

  useEffect(() => {
    if (canvas) {
      canvas.on("path:created", (e: any) => {
        const path = e.path;
        if (path) {
          path.set({
            objectCaching: false,
            erasable: true,
          });
        }
        enforceOutlineOnTop();
        saveHistory(canvas);
      });

      canvas.on("object:modified", handleCanvasAction);
      canvas.on("object:removed", handleCanvasAction);
      canvas.on("mouse:down", handleMouseDown);
      canvas.on("mouse:up", handleMouseUp);
      canvas.on("mouse:move", handleMouseMove);
      canvas.on("mouse:wheel", handleWheel);
      
      canvas.on("erasing:end", (e: any) => {
        const targets = e.targets || [];
        targets.forEach((obj: any) => {
          obj.set({ objectCaching: false });
          obj.dirty = true;
          if (isObjectFullyErased(obj)) {
            fabricRef.current?.remove(obj);
          }
        });
        enforceOutlineOnTop();
        fabricRef.current?.requestRenderAll();
        saveHistory(fabricRef.current); 
      });

      //ERASING

      //    canvas.on("erasing:end", () => {
      //   enforceOutlineOnTop();
      //   fabricRef.current?.requestRenderAll();
      //   saveHistory(fabricRef.current);
      // });

      return () => {
        canvas.off("path:created");
        canvas.off("object:modified");
        canvas.off("object:removed");
        canvas.off("mouse:down");
        canvas.off("mouse:up");
        canvas.off("mouse:move");
        canvas.off("mouse:wheel");
        canvas.off("erasing:end");
      };
    }
  }, [canvas]);

  if (isSubmitted) {
    const isTwist = initData?.hasOutline;

    return (
      <div className="main-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <div style={{
          display: 'flex', flexDirection: 'column', backgroundColor: '#f4f8ff', alignItems: 'center',
          borderRadius: '16px', border: '4px solid #1a2b4c', boxShadow: '3px 3px 0 #1a2b4c',
          padding: '40px', gap: '20px', textAlign: 'center', maxWidth: '500px'
        }}>
          <h1 style={{ color: '#1a2b4c', margin: 0, fontSize: '32px', fontWeight: 800 }}>
            🎉 {isTwist ? "Twist Submitted!" : "Outline Saved!"}
          </h1>
          <p style={{ color: '#4a628a', fontSize: '18px', fontWeight: 600, margin: 0 }}>
            {isTwist
              ? "Your artwork has been successfully added to the community gallery!"
              : "Your masterpiece has been securely locked in the Devvit database."}
          </p>
         
          <div className="divider-horizontal" style={{ width: '100%', margin: '10px 0' }}></div>
         
          <p style={{ color: '#1a2b4c', fontSize: '16px', fontWeight: 700, margin: 0 }}>
            {isTwist
              ? "Close this window and click 'View Submissions' on the main post to see your twist!"
              : "Please close this window and refresh your subreddit feed to see your new post!"}
          </p>
        </div>
      </div>
    );
  } else {
      return (
  <div className="main-container">
    {/* 1. COMPACT TOP NAVBAR */}
    <div className="floating-panel top-navbar">
      <div className="logo">TraceTwist</div>
      <button className="nav-btn" onClick={handleSubmit} disabled={isSubmitting}>
        {isSubmitting ? "Saving..." : "Submit Outline"}
      </button>
    </div>

    {/* 2. MAIN RESPONSIVE WORKSPACE WRAPPER */}
    <div className="workspace-wrapper">
      
      {/* DESKTOP ONLY: LEFT TOOLBAR PANEL */}
      <div className="desktop-side-panel lg:flex hidden">
        <div>
          <span className="desktop-label">History Actions</span>
          <div className="tool-group" style={{ display: 'flex', gap: '6px' }}>
            <button className="tool-btn" onClick={handleUndo} disabled={!canUndo} title="Undo">
              <Undo2 size={16} />
            </button>
            <button className="tool-btn" onClick={handleRedo} disabled={!canRedo} title="Redo">
              <Redo2 size={16} />
            </button>
          </div>
        </div>

        <div className="desktop-section-divider"></div>

        <div>
          <span className="desktop-label">Canvas Interaction</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button 
              className={`tool-btn desktop-action-row ${!isDrawingMode && !isErasing && selectedTool === null ? "active" : ""}`} 
              onClick={enableSelection}
            >
              <MousePointer2 size={16} /> <span>Transform Object</span>
            </button>
            
            <button 
              className={`tool-btn desktop-action-row ${isDrawingMode && !isErasing ? "active" : ""}`} 
              onClick={drawPencil}
            >
              <Pencil size={16} /> <span>Free Draw Pencil</span>
            </button>

            <button 
              className={`tool-btn desktop-action-row ${isErasing ? "active" : ""}`} 
              onClick={useEraser}
            >
              <Eraser size={16} /> <span>Object Eraser</span>
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE/TABLET ONLY: FALLBACK FLOATING SUB-TOOLBAR */}
        <div className="floating-panel sub-toolbar">
          <button className="tool-btn" onClick={handleUndo} disabled={!canUndo} title="Undo"><Undo2 size={16} /></button>
          <button className="tool-btn" onClick={handleRedo} disabled={!canRedo} title="Redo"><Redo2 size={16} /></button>
          <div className="divider-vertical" style={{ height: '20px', backgroundColor: '#e2e8f0', width: '1px' }}></div>
          <button className="tool-btn" onClick={enableSelection}><MousePointer2 size={16} /></button>
          
          {/* Keep the button here, but remove the nested dropdown from inside here */}
          <button className="tool-btn" onClick={() => setShapeDropdownOpen(!shapeDropdownOpen)}><Hexagon size={16} /></button>
          
          <button className="tool-btn" onClick={drawPencil}><Pencil size={16} /></button>
          <button className="tool-btn" onClick={useEraser}><Eraser size={16} /></button>
          <div className="divider-vertical" style={{ height: '20px', backgroundColor: '#e2e8f0', width: '1px' }}></div>
          <button className="tool-btn" onClick={handleClear} title="Clear Canvas"><Trash2 size={16} color="#ef4444" /></button>
        </div>

       

      {/* 3. CENTRAL CANVAS WORKSPACE */}
      <div className="workspace">
        
        {/* Dropdown sits right beneath navbar border */}
        {shapeDropdownOpen && (
          <div className="shapes-overlay-dropdown">
            <button className="tool-btn" onClick={addRectangle} title="Rectangle"><Square size={16} /></button>
            <button className="tool-btn" onClick={addCircle} title="Circle"><CircleIcon size={16} /></button>
            <button className="tool-btn" onClick={addTriangle} title="Triangle"><TriangleIcon size={16} /></button>
            <button className="tool-btn" onClick={addLine} title="Line"><Minus size={16} /></button>
          </div>
        )}

        <div className="canvas-border-box">
          <canvas ref={canvasRef} />
        </div>

        {/* 4. FIGMA-STYLE INSPECTOR BAR */}

{activeObject && (
  <div className="figma-inspector">
    <div className="inspector-left-group">
      
      {/* If the active object is a circle, render a single Diameter input parameter */}
      {activeObject.diameter !== undefined ? (
        <div className="inspector-input-field">
          <label>D:</label>
          <input 
            type="number" 
            value={activeObject.diameter} 
            onChange={(e) => handleDimensionChange('diameter', parseInt(e.target.value) || 0)}
          />
        </div>
      ) : (
        /* Otherwise, render standard structural Width and Height dimension boxes */
        <>
          <div className="inspector-input-field">
            <label>W:</label>
            <input 
              type="number" 
              value={activeObject.width} 
              onChange={(e) => handleDimensionChange('width', parseInt(e.target.value) || 0)}
            />
          </div>
          
          <div className="inspector-input-field">
            <label>H:</label>
            <input 
              type="number" 
              value={activeObject.height} 
              onChange={(e) => handleDimensionChange('height', parseInt(e.target.value) || 0)}
            />
          </div>
        </>
      )}
      
      <div className="divider-vertical" style={{ height: '16px', margin: '0 4px' }}></div>

      {/* Stroke Control with Left-aligned Popover */}
      <div style={{ position: 'relative' }}>
        <button 
          className={`tool-btn ${activePopover === 'stroke' ? 'active' : ''}`}
          onClick={() => setActivePopover(activePopover === 'stroke' ? null : 'stroke')}
        >
          <Paintbrush size={14} />
        </button>
        {activePopover === 'stroke' && (
          <div className="popover-dialog">
            <h4>Stroke Color</h4>
            <input 
              type="color" 
              value={activeObject.stroke} 
              onChange={(e) => handleStrokeColorChange(e.target.value)} 
            />
          </div>
        )}
      </div>

      {/* Fill Control with Left-aligned Popover */}
      <div style={{ position: 'relative' }}>
        <button 
          className={`tool-btn ${activePopover === 'fill' ? 'active' : ''}`}
          onClick={() => setActivePopover(activePopover === 'fill' ? null : 'fill')}
        >
          <PaintBucket size={14} />
        </button>
        {activePopover === 'fill' && (
          <div className="popover-dialog">
            <h4>Fill Settings</h4>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input 
                id="trans-cb"
                type="checkbox" 
                checked={activeObject.fill === null}
                onChange={(e) => handleFillColorChange(activeObject.fill || '#ffffff', e.target.checked)}
              />
              <label htmlFor="trans-cb" style={{ fontSize: '0.75rem' }}>Transparent</label>
            </div>
            {activeObject.fill !== null && (
              <input 
                type="color" 
                value={activeObject.fill || '#ffffff'} 
                onChange={(e) => handleFillColorChange(e.target.value, false)} 
              />
            )}
          </div>
        )}
      </div>
    </div>

    <button className="tool-btn" onClick={handleDeleteSelected} style={{ borderColor: '#ef4444' }}>
      <Trash2 size={14} color="#ef4444" />
    </button>
  </div>
)}
      </div>

      {/* DESKTOP ONLY: RIGHT PARAMETERS PANEL */}
      <div className="desktop-side-panel lg:flex hidden">
        <div>
          <span className="desktop-label">Vector Geometry</span>
          <button 
            className={`tool-btn desktop-action-row ${shapeDropdownOpen ? "active" : ""}`}
            onClick={() => setShapeDropdownOpen(!shapeDropdownOpen)}
          >
            <Hexagon size={16} /> <span>Add Shape Layer...</span>
          </button>
        </div>

        <div className="desktop-section-divider"></div>

        <div>
          <span className="desktop-label">Danger Zone</span>
          <button className="tool-btn desktop-action-row" onClick={handleClear} style={{ color: '#ef4444', borderColor: '#ef4444' }}>
            <Trash2 size={16} /> <span>Reset Board</span>
          </button>
        </div>
      </div>

    </div>
  </div>
);
  }
}

createRoot(document.getElementById('root')!).render(
  <Game />
);