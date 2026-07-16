import "./settings.css";
import { useEffect, useState } from "react";
import { Trash } from "lucide-react";

const Settings = ({
  canvas,
  isDrawingMode,
  isErasing,
  pencilWidth,
  eraserWidth,
  pencilColor,
  changePencilWidth,
  changeEraserWidth,
  changePencilColor,
  saveHistory,
}) => {
  const [selectedObject, setSelectedObject] = useState(null);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [hasFill, setHasFill] = useState(false);
  const [fillColor, setFillColor] = useState("#ffdf85");
  const [strokeColor, setStrokeColor] = useState("#000000");
  const [diameter, setDiameter] = useState("");

  const handleObjectSelection = (object) => {
    if (!object) return;

    setSelectedObject(object);
    const currentFill = object.get("fill");

    if (!currentFill || currentFill === "transparent") {
      setHasFill(false);
      setFillColor("#ffdf85");
    } else {
      setHasFill(true);
      setFillColor(currentFill);
    }

    setStrokeColor(object.get("stroke") || "#000000");

    if (object.type === "rect" || object.type === "triangle") {
      setWidth(Math.round(object.width * (object.scaleX || 1)));
      setHeight(Math.round(object.height * (object.scaleY || 1)));
    } else if (object.type === "circle") {
      setDiameter(Math.round(object.radius * 2 * (object.scaleX || 1)));
    } else if (object.type === "line") {
      setHeight(Math.round(object.strokeWidth));
    }
  };

  const clearSettings = () => {
    setWidth("");
    setHeight("");
    setFillColor("#ffdf85");
    setHasFill(false);
    setStrokeColor("#000000");
    setDiameter("");
  };

  useEffect(() => {
    if (!canvas) return;

    const handleSelection = (event) => {
      if (event.selected && event.selected[0]) {
        handleObjectSelection(event.selected[0]);
      }
    };

    const handleModification = (event) => {
      if (event.target) {
        handleObjectSelection(event.target);
      }
    };

    const handleClear = () => {
      setSelectedObject(null);
      clearSettings();
    };

    canvas.on("selection:created", handleSelection);
    canvas.on("selection:updated", handleSelection);
    canvas.on("selection:cleared", handleClear);
    canvas.on("object:modified", handleModification);
    canvas.on("object:scaling", handleModification);

    return () => {
      canvas.off("selection:created", handleSelection);
      canvas.off("selection:updated", handleSelection);
      canvas.off("selection:cleared", handleClear);
      canvas.off("object:modified", handleModification);
      canvas.off("object:scaling", handleModification);
    };
  }, [canvas]);

  const handleWidthChange = (e) => {
    const val = parseInt(e.target.value.replace(/,/g, ""), 10) || 0;
    setWidth(val);
    if (selectedObject && val >= 0) {
      selectedObject.set({ width: val, scaleX: 1 });
      selectedObject.setCoords();
      canvas.renderAll();
    }
  };

  const handleHeightChange = (e) => {
    const val = parseInt(e.target.value.replace(/,/g, ""), 10) || 0;
    setHeight(val);
    if (selectedObject && val >= 0) {
      if (selectedObject.type === "line") {
        selectedObject.set({ strokeWidth: val });
      } else {
        selectedObject.set({ height: val, scaleY: 1 });
      }
      selectedObject.setCoords();
      canvas.renderAll();
    }
  };

  const handleFillColorChange = (e) => {
    const val = e.target.value;
    setFillColor(val);
    if (selectedObject && selectedObject.type !== "line" && hasFill) {
      selectedObject.set({ fill: val });
      canvas.renderAll();
    }
  };

  const handleFillToggleChange = (e) => {
    const enabled = e.target.checked;
    setHasFill(enabled);
    if (selectedObject && selectedObject.type !== "line") {
      const targetColor = enabled ? fillColor : "transparent";
      selectedObject.set({ fill: targetColor });
      canvas.renderAll();
    }
  };

  const handleStrokeColorChange = (e) => {
    const val = e.target.value;
    setStrokeColor(val);
    if (selectedObject) {
      selectedObject.set({ stroke: val });
      canvas.renderAll();
    }
  };

  const handleDiameterChange = (e) => {
    const val = parseInt(e.target.value.replace(/,/g, ""), 10) || 0;
    setDiameter(val);
    if (selectedObject && selectedObject.type === "circle" && val >= 0) {
      selectedObject.set({ radius: val / 2, scaleX: 1, scaleY: 1 });
      selectedObject.setCoords();
      canvas.renderAll();
    }
  };

  const handleDeleteSelectedObject = () => {
    if (selectedObject && canvas) {
      canvas.remove(selectedObject);
      canvas.discardActiveObject();
      saveHistory(canvas);
      canvas.renderAll();
    }
  };

  return (
    <div>
      <h3>{isDrawingMode ? "Brush Settings" : "Object Settings"}</h3>

      {isDrawingMode ? (
        <div>
          <label htmlFor="brush-slider">
            {isErasing ? "Eraser Size: " : "Pencil Size: "}
            {isErasing ? eraserWidth : pencilWidth}px
          </label>
          <input
            id="brush-slider"
            type="range"
            min="1"
            max="100"
            value={isErasing ? eraserWidth : pencilWidth}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (isErasing) {
                changeEraserWidth(val);
              } else {
                changePencilWidth(val);
              }
            }}
            style={{ width: "100%", marginTop: "10px", cursor: "pointer" }}
          />

          {!isErasing && (
            <div style={{ marginTop: "16px" }}>
              <label htmlFor="pencil-color">Brush Color: </label>
              <input
                type="color"
                id="pencil-color"
                value={pencilColor}
                onChange={(e) => changePencilColor(e.target.value)}
              />
            </div>
          )}
        </div>
      ) : (
        <div>
          {!selectedObject && <p>Select an object to edit properties</p>}

          {selectedObject && (
            <div>
              {(selectedObject.type === "rect" ||
                selectedObject.type === "triangle") && (
                <>
                  <label htmlFor="width">Width: </label>
                  <input
                    type="number"
                    id="width"
                    value={width}
                    onChange={handleWidthChange}
                  />
                  <label htmlFor="height">Height: </label>
                  <input
                    type="number"
                    id="height"
                    value={height}
                    onChange={handleHeightChange}
                  />
                </>
              )}

              {selectedObject.type === "circle" && (
                <>
                  <label htmlFor="diameter">Diameter: </label>
                  <input
                    type="number"
                    id="diameter"
                    value={diameter}
                    onChange={handleDiameterChange}
                  />
                </>
              )}

              {selectedObject.type === "line" && (
                <>
                  <label htmlFor="thickness">Thickness: </label>
                  <input
                    type="number"
                    id="thickness"
                    value={height}
                    onChange={handleHeightChange}
                  />
                </>
              )}

              <div
                style={{
                  marginTop: "14px",
                  borderTop: "2px dashed #cbd5e1",
                  paddingTop: "10px",
                }}
              >
                <label htmlFor="strokeColor">Line/Stroke Color: </label>
                <input
                  type="color"
                  id="strokeColor"
                  value={strokeColor}
                  onChange={handleStrokeColorChange}
                />
              </div>

              {selectedObject.type !== "line" && (
                <div style={{ marginTop: "14px" }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      margin: "10px 0",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "14px",
                        fontWeight: "700",
                        color: "#1a2b4c",
                      }}
                    >
                      Fill Color
                    </span>
                    <label
                      className="switch"
                      style={{
                        position: "relative",
                        display: "inline-block",
                        width: "44px",
                        height: "22px",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={hasFill}
                        onChange={handleFillToggleChange}
                        style={{ opacity: 0, width: 0, height: 0 }}
                      />
                      <span className="slider" />
                    </label>
                  </div>

                  {hasFill ? (
                    <div style={{ marginTop: "6px" }}>
                      <input
                        type="color"
                        id="fillColor"
                        value={fillColor}
                        onChange={handleFillColorChange}
                      />
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: "10px",
                        border: "2px dashed #cbd5e1",
                        borderRadius: "8px",
                        textAlign: "center",
                        fontSize: "12px",
                        color: "#94a3b8",
                        fontWeight: "600",
                        backgroundColor: "#f8fafc",
                      }}
                    >
                      No Fill (Transparent)
                    </div>
                  )}
                </div>
              )}

              <div className="right-panel-delete" style={{ marginTop: "20px" }}>
                <p>Delete Selected Object: </p>
                <button
                  className="tool-btn"
                  onClick={handleDeleteSelectedObject}
                  title="Delete"
                >
                  <Trash size={20} color="#ef4444" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Settings;