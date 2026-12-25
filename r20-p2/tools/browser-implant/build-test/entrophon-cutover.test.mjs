var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/react/cjs/react.production.js
var require_react_production = __commonJS({
  "node_modules/react/cjs/react.production.js"(exports) {
    "use strict";
    var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
    var REACT_PORTAL_TYPE = Symbol.for("react.portal");
    var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
    var REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode");
    var REACT_PROFILER_TYPE = Symbol.for("react.profiler");
    var REACT_CONSUMER_TYPE = Symbol.for("react.consumer");
    var REACT_CONTEXT_TYPE = Symbol.for("react.context");
    var REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");
    var REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
    var REACT_MEMO_TYPE = Symbol.for("react.memo");
    var REACT_LAZY_TYPE = Symbol.for("react.lazy");
    var REACT_ACTIVITY_TYPE = Symbol.for("react.activity");
    var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
    function getIteratorFn(maybeIterable) {
      if (null === maybeIterable || "object" !== typeof maybeIterable) return null;
      maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
      return "function" === typeof maybeIterable ? maybeIterable : null;
    }
    var ReactNoopUpdateQueue = {
      isMounted: function() {
        return false;
      },
      enqueueForceUpdate: function() {
      },
      enqueueReplaceState: function() {
      },
      enqueueSetState: function() {
      }
    };
    var assign = Object.assign;
    var emptyObject = {};
    function Component(props, context, updater) {
      this.props = props;
      this.context = context;
      this.refs = emptyObject;
      this.updater = updater || ReactNoopUpdateQueue;
    }
    Component.prototype.isReactComponent = {};
    Component.prototype.setState = function(partialState, callback) {
      if ("object" !== typeof partialState && "function" !== typeof partialState && null != partialState)
        throw Error(
          "takes an object of state variables to update or a function which returns an object of state variables."
        );
      this.updater.enqueueSetState(this, partialState, callback, "setState");
    };
    Component.prototype.forceUpdate = function(callback) {
      this.updater.enqueueForceUpdate(this, callback, "forceUpdate");
    };
    function ComponentDummy() {
    }
    ComponentDummy.prototype = Component.prototype;
    function PureComponent(props, context, updater) {
      this.props = props;
      this.context = context;
      this.refs = emptyObject;
      this.updater = updater || ReactNoopUpdateQueue;
    }
    var pureComponentPrototype = PureComponent.prototype = new ComponentDummy();
    pureComponentPrototype.constructor = PureComponent;
    assign(pureComponentPrototype, Component.prototype);
    pureComponentPrototype.isPureReactComponent = true;
    var isArrayImpl = Array.isArray;
    function noop() {
    }
    var ReactSharedInternals = { H: null, A: null, T: null, S: null };
    var hasOwnProperty = Object.prototype.hasOwnProperty;
    function ReactElement(type, key, props) {
      var refProp = props.ref;
      return {
        $$typeof: REACT_ELEMENT_TYPE,
        type,
        key,
        ref: void 0 !== refProp ? refProp : null,
        props
      };
    }
    function cloneAndReplaceKey(oldElement, newKey) {
      return ReactElement(oldElement.type, newKey, oldElement.props);
    }
    function isValidElement(object) {
      return "object" === typeof object && null !== object && object.$$typeof === REACT_ELEMENT_TYPE;
    }
    function escape(key) {
      var escaperLookup = { "=": "=0", ":": "=2" };
      return "$" + key.replace(/[=:]/g, function(match) {
        return escaperLookup[match];
      });
    }
    var userProvidedKeyEscapeRegex = /\/+/g;
    function getElementKey(element, index) {
      return "object" === typeof element && null !== element && null != element.key ? escape("" + element.key) : index.toString(36);
    }
    function resolveThenable(thenable) {
      switch (thenable.status) {
        case "fulfilled":
          return thenable.value;
        case "rejected":
          throw thenable.reason;
        default:
          switch ("string" === typeof thenable.status ? thenable.then(noop, noop) : (thenable.status = "pending", thenable.then(
            function(fulfilledValue) {
              "pending" === thenable.status && (thenable.status = "fulfilled", thenable.value = fulfilledValue);
            },
            function(error) {
              "pending" === thenable.status && (thenable.status = "rejected", thenable.reason = error);
            }
          )), thenable.status) {
            case "fulfilled":
              return thenable.value;
            case "rejected":
              throw thenable.reason;
          }
      }
      throw thenable;
    }
    function mapIntoArray(children, array, escapedPrefix, nameSoFar, callback) {
      var type = typeof children;
      if ("undefined" === type || "boolean" === type) children = null;
      var invokeCallback = false;
      if (null === children) invokeCallback = true;
      else
        switch (type) {
          case "bigint":
          case "string":
          case "number":
            invokeCallback = true;
            break;
          case "object":
            switch (children.$$typeof) {
              case REACT_ELEMENT_TYPE:
              case REACT_PORTAL_TYPE:
                invokeCallback = true;
                break;
              case REACT_LAZY_TYPE:
                return invokeCallback = children._init, mapIntoArray(
                  invokeCallback(children._payload),
                  array,
                  escapedPrefix,
                  nameSoFar,
                  callback
                );
            }
        }
      if (invokeCallback)
        return callback = callback(children), invokeCallback = "" === nameSoFar ? "." + getElementKey(children, 0) : nameSoFar, isArrayImpl(callback) ? (escapedPrefix = "", null != invokeCallback && (escapedPrefix = invokeCallback.replace(userProvidedKeyEscapeRegex, "$&/") + "/"), mapIntoArray(callback, array, escapedPrefix, "", function(c) {
          return c;
        })) : null != callback && (isValidElement(callback) && (callback = cloneAndReplaceKey(
          callback,
          escapedPrefix + (null == callback.key || children && children.key === callback.key ? "" : ("" + callback.key).replace(
            userProvidedKeyEscapeRegex,
            "$&/"
          ) + "/") + invokeCallback
        )), array.push(callback)), 1;
      invokeCallback = 0;
      var nextNamePrefix = "" === nameSoFar ? "." : nameSoFar + ":";
      if (isArrayImpl(children))
        for (var i = 0; i < children.length; i++)
          nameSoFar = children[i], type = nextNamePrefix + getElementKey(nameSoFar, i), invokeCallback += mapIntoArray(
            nameSoFar,
            array,
            escapedPrefix,
            type,
            callback
          );
      else if (i = getIteratorFn(children), "function" === typeof i)
        for (children = i.call(children), i = 0; !(nameSoFar = children.next()).done; )
          nameSoFar = nameSoFar.value, type = nextNamePrefix + getElementKey(nameSoFar, i++), invokeCallback += mapIntoArray(
            nameSoFar,
            array,
            escapedPrefix,
            type,
            callback
          );
      else if ("object" === type) {
        if ("function" === typeof children.then)
          return mapIntoArray(
            resolveThenable(children),
            array,
            escapedPrefix,
            nameSoFar,
            callback
          );
        array = String(children);
        throw Error(
          "Objects are not valid as a React child (found: " + ("[object Object]" === array ? "object with keys {" + Object.keys(children).join(", ") + "}" : array) + "). If you meant to render a collection of children, use an array instead."
        );
      }
      return invokeCallback;
    }
    function mapChildren(children, func, context) {
      if (null == children) return children;
      var result = [], count = 0;
      mapIntoArray(children, result, "", "", function(child) {
        return func.call(context, child, count++);
      });
      return result;
    }
    function lazyInitializer(payload) {
      if (-1 === payload._status) {
        var ctor = payload._result;
        ctor = ctor();
        ctor.then(
          function(moduleObject) {
            if (0 === payload._status || -1 === payload._status)
              payload._status = 1, payload._result = moduleObject;
          },
          function(error) {
            if (0 === payload._status || -1 === payload._status)
              payload._status = 2, payload._result = error;
          }
        );
        -1 === payload._status && (payload._status = 0, payload._result = ctor);
      }
      if (1 === payload._status) return payload._result.default;
      throw payload._result;
    }
    var reportGlobalError = "function" === typeof reportError ? reportError : function(error) {
      if ("object" === typeof window && "function" === typeof window.ErrorEvent) {
        var event = new window.ErrorEvent("error", {
          bubbles: true,
          cancelable: true,
          message: "object" === typeof error && null !== error && "string" === typeof error.message ? String(error.message) : String(error),
          error
        });
        if (!window.dispatchEvent(event)) return;
      } else if ("object" === typeof process && "function" === typeof process.emit) {
        process.emit("uncaughtException", error);
        return;
      }
      console.error(error);
    };
    var Children = {
      map: mapChildren,
      forEach: function(children, forEachFunc, forEachContext) {
        mapChildren(
          children,
          function() {
            forEachFunc.apply(this, arguments);
          },
          forEachContext
        );
      },
      count: function(children) {
        var n = 0;
        mapChildren(children, function() {
          n++;
        });
        return n;
      },
      toArray: function(children) {
        return mapChildren(children, function(child) {
          return child;
        }) || [];
      },
      only: function(children) {
        if (!isValidElement(children))
          throw Error(
            "React.Children.only expected to receive a single React element child."
          );
        return children;
      }
    };
    exports.Activity = REACT_ACTIVITY_TYPE;
    exports.Children = Children;
    exports.Component = Component;
    exports.Fragment = REACT_FRAGMENT_TYPE;
    exports.Profiler = REACT_PROFILER_TYPE;
    exports.PureComponent = PureComponent;
    exports.StrictMode = REACT_STRICT_MODE_TYPE;
    exports.Suspense = REACT_SUSPENSE_TYPE;
    exports.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = ReactSharedInternals;
    exports.__COMPILER_RUNTIME = {
      __proto__: null,
      c: function(size) {
        return ReactSharedInternals.H.useMemoCache(size);
      }
    };
    exports.cache = function(fn) {
      return function() {
        return fn.apply(null, arguments);
      };
    };
    exports.cacheSignal = function() {
      return null;
    };
    exports.cloneElement = function(element, config, children) {
      if (null === element || void 0 === element)
        throw Error(
          "The argument must be a React element, but you passed " + element + "."
        );
      var props = assign({}, element.props), key = element.key;
      if (null != config)
        for (propName in void 0 !== config.key && (key = "" + config.key), config)
          !hasOwnProperty.call(config, propName) || "key" === propName || "__self" === propName || "__source" === propName || "ref" === propName && void 0 === config.ref || (props[propName] = config[propName]);
      var propName = arguments.length - 2;
      if (1 === propName) props.children = children;
      else if (1 < propName) {
        for (var childArray = Array(propName), i = 0; i < propName; i++)
          childArray[i] = arguments[i + 2];
        props.children = childArray;
      }
      return ReactElement(element.type, key, props);
    };
    exports.createContext = function(defaultValue) {
      defaultValue = {
        $$typeof: REACT_CONTEXT_TYPE,
        _currentValue: defaultValue,
        _currentValue2: defaultValue,
        _threadCount: 0,
        Provider: null,
        Consumer: null
      };
      defaultValue.Provider = defaultValue;
      defaultValue.Consumer = {
        $$typeof: REACT_CONSUMER_TYPE,
        _context: defaultValue
      };
      return defaultValue;
    };
    exports.createElement = function(type, config, children) {
      var propName, props = {}, key = null;
      if (null != config)
        for (propName in void 0 !== config.key && (key = "" + config.key), config)
          hasOwnProperty.call(config, propName) && "key" !== propName && "__self" !== propName && "__source" !== propName && (props[propName] = config[propName]);
      var childrenLength = arguments.length - 2;
      if (1 === childrenLength) props.children = children;
      else if (1 < childrenLength) {
        for (var childArray = Array(childrenLength), i = 0; i < childrenLength; i++)
          childArray[i] = arguments[i + 2];
        props.children = childArray;
      }
      if (type && type.defaultProps)
        for (propName in childrenLength = type.defaultProps, childrenLength)
          void 0 === props[propName] && (props[propName] = childrenLength[propName]);
      return ReactElement(type, key, props);
    };
    exports.createRef = function() {
      return { current: null };
    };
    exports.forwardRef = function(render) {
      return { $$typeof: REACT_FORWARD_REF_TYPE, render };
    };
    exports.isValidElement = isValidElement;
    exports.lazy = function(ctor) {
      return {
        $$typeof: REACT_LAZY_TYPE,
        _payload: { _status: -1, _result: ctor },
        _init: lazyInitializer
      };
    };
    exports.memo = function(type, compare) {
      return {
        $$typeof: REACT_MEMO_TYPE,
        type,
        compare: void 0 === compare ? null : compare
      };
    };
    exports.startTransition = function(scope) {
      var prevTransition = ReactSharedInternals.T, currentTransition = {};
      ReactSharedInternals.T = currentTransition;
      try {
        var returnValue = scope(), onStartTransitionFinish = ReactSharedInternals.S;
        null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
        "object" === typeof returnValue && null !== returnValue && "function" === typeof returnValue.then && returnValue.then(noop, reportGlobalError);
      } catch (error) {
        reportGlobalError(error);
      } finally {
        null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
      }
    };
    exports.unstable_useCacheRefresh = function() {
      return ReactSharedInternals.H.useCacheRefresh();
    };
    exports.use = function(usable) {
      return ReactSharedInternals.H.use(usable);
    };
    exports.useActionState = function(action, initialState, permalink) {
      return ReactSharedInternals.H.useActionState(action, initialState, permalink);
    };
    exports.useCallback = function(callback, deps) {
      return ReactSharedInternals.H.useCallback(callback, deps);
    };
    exports.useContext = function(Context) {
      return ReactSharedInternals.H.useContext(Context);
    };
    exports.useDebugValue = function() {
    };
    exports.useDeferredValue = function(value, initialValue) {
      return ReactSharedInternals.H.useDeferredValue(value, initialValue);
    };
    exports.useEffect = function(create, deps) {
      return ReactSharedInternals.H.useEffect(create, deps);
    };
    exports.useEffectEvent = function(callback) {
      return ReactSharedInternals.H.useEffectEvent(callback);
    };
    exports.useId = function() {
      return ReactSharedInternals.H.useId();
    };
    exports.useImperativeHandle = function(ref, create, deps) {
      return ReactSharedInternals.H.useImperativeHandle(ref, create, deps);
    };
    exports.useInsertionEffect = function(create, deps) {
      return ReactSharedInternals.H.useInsertionEffect(create, deps);
    };
    exports.useLayoutEffect = function(create, deps) {
      return ReactSharedInternals.H.useLayoutEffect(create, deps);
    };
    exports.useMemo = function(create, deps) {
      return ReactSharedInternals.H.useMemo(create, deps);
    };
    exports.useOptimistic = function(passthrough, reducer) {
      return ReactSharedInternals.H.useOptimistic(passthrough, reducer);
    };
    exports.useReducer = function(reducer, initialArg, init) {
      return ReactSharedInternals.H.useReducer(reducer, initialArg, init);
    };
    exports.useRef = function(initialValue) {
      return ReactSharedInternals.H.useRef(initialValue);
    };
    exports.useState = function(initialState) {
      return ReactSharedInternals.H.useState(initialState);
    };
    exports.useSyncExternalStore = function(subscribe, getSnapshot, getServerSnapshot) {
      return ReactSharedInternals.H.useSyncExternalStore(
        subscribe,
        getSnapshot,
        getServerSnapshot
      );
    };
    exports.useTransition = function() {
      return ReactSharedInternals.H.useTransition();
    };
    exports.version = "19.2.3";
  }
});

// node_modules/react/cjs/react.development.js
var require_react_development = __commonJS({
  "node_modules/react/cjs/react.development.js"(exports, module) {
    "use strict";
    "production" !== process.env.NODE_ENV && (function() {
      function defineDeprecationWarning(methodName, info) {
        Object.defineProperty(Component.prototype, methodName, {
          get: function() {
            console.warn(
              "%s(...) is deprecated in plain JavaScript React classes. %s",
              info[0],
              info[1]
            );
          }
        });
      }
      function getIteratorFn(maybeIterable) {
        if (null === maybeIterable || "object" !== typeof maybeIterable)
          return null;
        maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
        return "function" === typeof maybeIterable ? maybeIterable : null;
      }
      function warnNoop(publicInstance, callerName) {
        publicInstance = (publicInstance = publicInstance.constructor) && (publicInstance.displayName || publicInstance.name) || "ReactClass";
        var warningKey = publicInstance + "." + callerName;
        didWarnStateUpdateForUnmountedComponent[warningKey] || (console.error(
          "Can't call %s on a component that is not yet mounted. This is a no-op, but it might indicate a bug in your application. Instead, assign to `this.state` directly or define a `state = {};` class property with the desired state in the %s component.",
          callerName,
          publicInstance
        ), didWarnStateUpdateForUnmountedComponent[warningKey] = true);
      }
      function Component(props, context, updater) {
        this.props = props;
        this.context = context;
        this.refs = emptyObject;
        this.updater = updater || ReactNoopUpdateQueue;
      }
      function ComponentDummy() {
      }
      function PureComponent(props, context, updater) {
        this.props = props;
        this.context = context;
        this.refs = emptyObject;
        this.updater = updater || ReactNoopUpdateQueue;
      }
      function noop() {
      }
      function testStringCoercion(value) {
        return "" + value;
      }
      function checkKeyStringCoercion(value) {
        try {
          testStringCoercion(value);
          var JSCompiler_inline_result = false;
        } catch (e) {
          JSCompiler_inline_result = true;
        }
        if (JSCompiler_inline_result) {
          JSCompiler_inline_result = console;
          var JSCompiler_temp_const = JSCompiler_inline_result.error;
          var JSCompiler_inline_result$jscomp$0 = "function" === typeof Symbol && Symbol.toStringTag && value[Symbol.toStringTag] || value.constructor.name || "Object";
          JSCompiler_temp_const.call(
            JSCompiler_inline_result,
            "The provided key is an unsupported type %s. This value must be coerced to a string before using it here.",
            JSCompiler_inline_result$jscomp$0
          );
          return testStringCoercion(value);
        }
      }
      function getComponentNameFromType(type) {
        if (null == type) return null;
        if ("function" === typeof type)
          return type.$$typeof === REACT_CLIENT_REFERENCE ? null : type.displayName || type.name || null;
        if ("string" === typeof type) return type;
        switch (type) {
          case REACT_FRAGMENT_TYPE:
            return "Fragment";
          case REACT_PROFILER_TYPE:
            return "Profiler";
          case REACT_STRICT_MODE_TYPE:
            return "StrictMode";
          case REACT_SUSPENSE_TYPE:
            return "Suspense";
          case REACT_SUSPENSE_LIST_TYPE:
            return "SuspenseList";
          case REACT_ACTIVITY_TYPE:
            return "Activity";
        }
        if ("object" === typeof type)
          switch ("number" === typeof type.tag && console.error(
            "Received an unexpected object in getComponentNameFromType(). This is likely a bug in React. Please file an issue."
          ), type.$$typeof) {
            case REACT_PORTAL_TYPE:
              return "Portal";
            case REACT_CONTEXT_TYPE:
              return type.displayName || "Context";
            case REACT_CONSUMER_TYPE:
              return (type._context.displayName || "Context") + ".Consumer";
            case REACT_FORWARD_REF_TYPE:
              var innerType = type.render;
              type = type.displayName;
              type || (type = innerType.displayName || innerType.name || "", type = "" !== type ? "ForwardRef(" + type + ")" : "ForwardRef");
              return type;
            case REACT_MEMO_TYPE:
              return innerType = type.displayName || null, null !== innerType ? innerType : getComponentNameFromType(type.type) || "Memo";
            case REACT_LAZY_TYPE:
              innerType = type._payload;
              type = type._init;
              try {
                return getComponentNameFromType(type(innerType));
              } catch (x) {
              }
          }
        return null;
      }
      function getTaskName(type) {
        if (type === REACT_FRAGMENT_TYPE) return "<>";
        if ("object" === typeof type && null !== type && type.$$typeof === REACT_LAZY_TYPE)
          return "<...>";
        try {
          var name = getComponentNameFromType(type);
          return name ? "<" + name + ">" : "<...>";
        } catch (x) {
          return "<...>";
        }
      }
      function getOwner() {
        var dispatcher = ReactSharedInternals.A;
        return null === dispatcher ? null : dispatcher.getOwner();
      }
      function UnknownOwner() {
        return Error("react-stack-top-frame");
      }
      function hasValidKey(config) {
        if (hasOwnProperty.call(config, "key")) {
          var getter = Object.getOwnPropertyDescriptor(config, "key").get;
          if (getter && getter.isReactWarning) return false;
        }
        return void 0 !== config.key;
      }
      function defineKeyPropWarningGetter(props, displayName) {
        function warnAboutAccessingKey() {
          specialPropKeyWarningShown || (specialPropKeyWarningShown = true, console.error(
            "%s: `key` is not a prop. Trying to access it will result in `undefined` being returned. If you need to access the same value within the child component, you should pass it as a different prop. (https://react.dev/link/special-props)",
            displayName
          ));
        }
        warnAboutAccessingKey.isReactWarning = true;
        Object.defineProperty(props, "key", {
          get: warnAboutAccessingKey,
          configurable: true
        });
      }
      function elementRefGetterWithDeprecationWarning() {
        var componentName = getComponentNameFromType(this.type);
        didWarnAboutElementRef[componentName] || (didWarnAboutElementRef[componentName] = true, console.error(
          "Accessing element.ref was removed in React 19. ref is now a regular prop. It will be removed from the JSX Element type in a future release."
        ));
        componentName = this.props.ref;
        return void 0 !== componentName ? componentName : null;
      }
      function ReactElement(type, key, props, owner, debugStack, debugTask) {
        var refProp = props.ref;
        type = {
          $$typeof: REACT_ELEMENT_TYPE,
          type,
          key,
          props,
          _owner: owner
        };
        null !== (void 0 !== refProp ? refProp : null) ? Object.defineProperty(type, "ref", {
          enumerable: false,
          get: elementRefGetterWithDeprecationWarning
        }) : Object.defineProperty(type, "ref", { enumerable: false, value: null });
        type._store = {};
        Object.defineProperty(type._store, "validated", {
          configurable: false,
          enumerable: false,
          writable: true,
          value: 0
        });
        Object.defineProperty(type, "_debugInfo", {
          configurable: false,
          enumerable: false,
          writable: true,
          value: null
        });
        Object.defineProperty(type, "_debugStack", {
          configurable: false,
          enumerable: false,
          writable: true,
          value: debugStack
        });
        Object.defineProperty(type, "_debugTask", {
          configurable: false,
          enumerable: false,
          writable: true,
          value: debugTask
        });
        Object.freeze && (Object.freeze(type.props), Object.freeze(type));
        return type;
      }
      function cloneAndReplaceKey(oldElement, newKey) {
        newKey = ReactElement(
          oldElement.type,
          newKey,
          oldElement.props,
          oldElement._owner,
          oldElement._debugStack,
          oldElement._debugTask
        );
        oldElement._store && (newKey._store.validated = oldElement._store.validated);
        return newKey;
      }
      function validateChildKeys(node) {
        isValidElement(node) ? node._store && (node._store.validated = 1) : "object" === typeof node && null !== node && node.$$typeof === REACT_LAZY_TYPE && ("fulfilled" === node._payload.status ? isValidElement(node._payload.value) && node._payload.value._store && (node._payload.value._store.validated = 1) : node._store && (node._store.validated = 1));
      }
      function isValidElement(object) {
        return "object" === typeof object && null !== object && object.$$typeof === REACT_ELEMENT_TYPE;
      }
      function escape(key) {
        var escaperLookup = { "=": "=0", ":": "=2" };
        return "$" + key.replace(/[=:]/g, function(match) {
          return escaperLookup[match];
        });
      }
      function getElementKey(element, index) {
        return "object" === typeof element && null !== element && null != element.key ? (checkKeyStringCoercion(element.key), escape("" + element.key)) : index.toString(36);
      }
      function resolveThenable(thenable) {
        switch (thenable.status) {
          case "fulfilled":
            return thenable.value;
          case "rejected":
            throw thenable.reason;
          default:
            switch ("string" === typeof thenable.status ? thenable.then(noop, noop) : (thenable.status = "pending", thenable.then(
              function(fulfilledValue) {
                "pending" === thenable.status && (thenable.status = "fulfilled", thenable.value = fulfilledValue);
              },
              function(error) {
                "pending" === thenable.status && (thenable.status = "rejected", thenable.reason = error);
              }
            )), thenable.status) {
              case "fulfilled":
                return thenable.value;
              case "rejected":
                throw thenable.reason;
            }
        }
        throw thenable;
      }
      function mapIntoArray(children, array, escapedPrefix, nameSoFar, callback) {
        var type = typeof children;
        if ("undefined" === type || "boolean" === type) children = null;
        var invokeCallback = false;
        if (null === children) invokeCallback = true;
        else
          switch (type) {
            case "bigint":
            case "string":
            case "number":
              invokeCallback = true;
              break;
            case "object":
              switch (children.$$typeof) {
                case REACT_ELEMENT_TYPE:
                case REACT_PORTAL_TYPE:
                  invokeCallback = true;
                  break;
                case REACT_LAZY_TYPE:
                  return invokeCallback = children._init, mapIntoArray(
                    invokeCallback(children._payload),
                    array,
                    escapedPrefix,
                    nameSoFar,
                    callback
                  );
              }
          }
        if (invokeCallback) {
          invokeCallback = children;
          callback = callback(invokeCallback);
          var childKey = "" === nameSoFar ? "." + getElementKey(invokeCallback, 0) : nameSoFar;
          isArrayImpl(callback) ? (escapedPrefix = "", null != childKey && (escapedPrefix = childKey.replace(userProvidedKeyEscapeRegex, "$&/") + "/"), mapIntoArray(callback, array, escapedPrefix, "", function(c) {
            return c;
          })) : null != callback && (isValidElement(callback) && (null != callback.key && (invokeCallback && invokeCallback.key === callback.key || checkKeyStringCoercion(callback.key)), escapedPrefix = cloneAndReplaceKey(
            callback,
            escapedPrefix + (null == callback.key || invokeCallback && invokeCallback.key === callback.key ? "" : ("" + callback.key).replace(
              userProvidedKeyEscapeRegex,
              "$&/"
            ) + "/") + childKey
          ), "" !== nameSoFar && null != invokeCallback && isValidElement(invokeCallback) && null == invokeCallback.key && invokeCallback._store && !invokeCallback._store.validated && (escapedPrefix._store.validated = 2), callback = escapedPrefix), array.push(callback));
          return 1;
        }
        invokeCallback = 0;
        childKey = "" === nameSoFar ? "." : nameSoFar + ":";
        if (isArrayImpl(children))
          for (var i = 0; i < children.length; i++)
            nameSoFar = children[i], type = childKey + getElementKey(nameSoFar, i), invokeCallback += mapIntoArray(
              nameSoFar,
              array,
              escapedPrefix,
              type,
              callback
            );
        else if (i = getIteratorFn(children), "function" === typeof i)
          for (i === children.entries && (didWarnAboutMaps || console.warn(
            "Using Maps as children is not supported. Use an array of keyed ReactElements instead."
          ), didWarnAboutMaps = true), children = i.call(children), i = 0; !(nameSoFar = children.next()).done; )
            nameSoFar = nameSoFar.value, type = childKey + getElementKey(nameSoFar, i++), invokeCallback += mapIntoArray(
              nameSoFar,
              array,
              escapedPrefix,
              type,
              callback
            );
        else if ("object" === type) {
          if ("function" === typeof children.then)
            return mapIntoArray(
              resolveThenable(children),
              array,
              escapedPrefix,
              nameSoFar,
              callback
            );
          array = String(children);
          throw Error(
            "Objects are not valid as a React child (found: " + ("[object Object]" === array ? "object with keys {" + Object.keys(children).join(", ") + "}" : array) + "). If you meant to render a collection of children, use an array instead."
          );
        }
        return invokeCallback;
      }
      function mapChildren(children, func, context) {
        if (null == children) return children;
        var result = [], count = 0;
        mapIntoArray(children, result, "", "", function(child) {
          return func.call(context, child, count++);
        });
        return result;
      }
      function lazyInitializer(payload) {
        if (-1 === payload._status) {
          var ioInfo = payload._ioInfo;
          null != ioInfo && (ioInfo.start = ioInfo.end = performance.now());
          ioInfo = payload._result;
          var thenable = ioInfo();
          thenable.then(
            function(moduleObject) {
              if (0 === payload._status || -1 === payload._status) {
                payload._status = 1;
                payload._result = moduleObject;
                var _ioInfo = payload._ioInfo;
                null != _ioInfo && (_ioInfo.end = performance.now());
                void 0 === thenable.status && (thenable.status = "fulfilled", thenable.value = moduleObject);
              }
            },
            function(error) {
              if (0 === payload._status || -1 === payload._status) {
                payload._status = 2;
                payload._result = error;
                var _ioInfo2 = payload._ioInfo;
                null != _ioInfo2 && (_ioInfo2.end = performance.now());
                void 0 === thenable.status && (thenable.status = "rejected", thenable.reason = error);
              }
            }
          );
          ioInfo = payload._ioInfo;
          if (null != ioInfo) {
            ioInfo.value = thenable;
            var displayName = thenable.displayName;
            "string" === typeof displayName && (ioInfo.name = displayName);
          }
          -1 === payload._status && (payload._status = 0, payload._result = thenable);
        }
        if (1 === payload._status)
          return ioInfo = payload._result, void 0 === ioInfo && console.error(
            "lazy: Expected the result of a dynamic import() call. Instead received: %s\n\nYour code should look like: \n  const MyComponent = lazy(() => import('./MyComponent'))\n\nDid you accidentally put curly braces around the import?",
            ioInfo
          ), "default" in ioInfo || console.error(
            "lazy: Expected the result of a dynamic import() call. Instead received: %s\n\nYour code should look like: \n  const MyComponent = lazy(() => import('./MyComponent'))",
            ioInfo
          ), ioInfo.default;
        throw payload._result;
      }
      function resolveDispatcher() {
        var dispatcher = ReactSharedInternals.H;
        null === dispatcher && console.error(
          "Invalid hook call. Hooks can only be called inside of the body of a function component. This could happen for one of the following reasons:\n1. You might have mismatching versions of React and the renderer (such as React DOM)\n2. You might be breaking the Rules of Hooks\n3. You might have more than one copy of React in the same app\nSee https://react.dev/link/invalid-hook-call for tips about how to debug and fix this problem."
        );
        return dispatcher;
      }
      function releaseAsyncTransition() {
        ReactSharedInternals.asyncTransitions--;
      }
      function enqueueTask(task) {
        if (null === enqueueTaskImpl)
          try {
            var requireString = ("require" + Math.random()).slice(0, 7);
            enqueueTaskImpl = (module && module[requireString]).call(
              module,
              "timers"
            ).setImmediate;
          } catch (_err) {
            enqueueTaskImpl = function(callback) {
              false === didWarnAboutMessageChannel && (didWarnAboutMessageChannel = true, "undefined" === typeof MessageChannel && console.error(
                "This browser does not have a MessageChannel implementation, so enqueuing tasks via await act(async () => ...) will fail. Please file an issue at https://github.com/facebook/react/issues if you encounter this warning."
              ));
              var channel = new MessageChannel();
              channel.port1.onmessage = callback;
              channel.port2.postMessage(void 0);
            };
          }
        return enqueueTaskImpl(task);
      }
      function aggregateErrors(errors) {
        return 1 < errors.length && "function" === typeof AggregateError ? new AggregateError(errors) : errors[0];
      }
      function popActScope(prevActQueue, prevActScopeDepth) {
        prevActScopeDepth !== actScopeDepth - 1 && console.error(
          "You seem to have overlapping act() calls, this is not supported. Be sure to await previous act() calls before making a new one. "
        );
        actScopeDepth = prevActScopeDepth;
      }
      function recursivelyFlushAsyncActWork(returnValue, resolve, reject) {
        var queue = ReactSharedInternals.actQueue;
        if (null !== queue)
          if (0 !== queue.length)
            try {
              flushActQueue(queue);
              enqueueTask(function() {
                return recursivelyFlushAsyncActWork(returnValue, resolve, reject);
              });
              return;
            } catch (error) {
              ReactSharedInternals.thrownErrors.push(error);
            }
          else ReactSharedInternals.actQueue = null;
        0 < ReactSharedInternals.thrownErrors.length ? (queue = aggregateErrors(ReactSharedInternals.thrownErrors), ReactSharedInternals.thrownErrors.length = 0, reject(queue)) : resolve(returnValue);
      }
      function flushActQueue(queue) {
        if (!isFlushing) {
          isFlushing = true;
          var i = 0;
          try {
            for (; i < queue.length; i++) {
              var callback = queue[i];
              do {
                ReactSharedInternals.didUsePromise = false;
                var continuation = callback(false);
                if (null !== continuation) {
                  if (ReactSharedInternals.didUsePromise) {
                    queue[i] = callback;
                    queue.splice(0, i);
                    return;
                  }
                  callback = continuation;
                } else break;
              } while (1);
            }
            queue.length = 0;
          } catch (error) {
            queue.splice(0, i + 1), ReactSharedInternals.thrownErrors.push(error);
          } finally {
            isFlushing = false;
          }
        }
      }
      "undefined" !== typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ && "function" === typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.registerInternalModuleStart && __REACT_DEVTOOLS_GLOBAL_HOOK__.registerInternalModuleStart(Error());
      var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element"), REACT_PORTAL_TYPE = Symbol.for("react.portal"), REACT_FRAGMENT_TYPE = Symbol.for("react.fragment"), REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode"), REACT_PROFILER_TYPE = Symbol.for("react.profiler"), REACT_CONSUMER_TYPE = Symbol.for("react.consumer"), REACT_CONTEXT_TYPE = Symbol.for("react.context"), REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref"), REACT_SUSPENSE_TYPE = Symbol.for("react.suspense"), REACT_SUSPENSE_LIST_TYPE = Symbol.for("react.suspense_list"), REACT_MEMO_TYPE = Symbol.for("react.memo"), REACT_LAZY_TYPE = Symbol.for("react.lazy"), REACT_ACTIVITY_TYPE = Symbol.for("react.activity"), MAYBE_ITERATOR_SYMBOL = Symbol.iterator, didWarnStateUpdateForUnmountedComponent = {}, ReactNoopUpdateQueue = {
        isMounted: function() {
          return false;
        },
        enqueueForceUpdate: function(publicInstance) {
          warnNoop(publicInstance, "forceUpdate");
        },
        enqueueReplaceState: function(publicInstance) {
          warnNoop(publicInstance, "replaceState");
        },
        enqueueSetState: function(publicInstance) {
          warnNoop(publicInstance, "setState");
        }
      }, assign = Object.assign, emptyObject = {};
      Object.freeze(emptyObject);
      Component.prototype.isReactComponent = {};
      Component.prototype.setState = function(partialState, callback) {
        if ("object" !== typeof partialState && "function" !== typeof partialState && null != partialState)
          throw Error(
            "takes an object of state variables to update or a function which returns an object of state variables."
          );
        this.updater.enqueueSetState(this, partialState, callback, "setState");
      };
      Component.prototype.forceUpdate = function(callback) {
        this.updater.enqueueForceUpdate(this, callback, "forceUpdate");
      };
      var deprecatedAPIs = {
        isMounted: [
          "isMounted",
          "Instead, make sure to clean up subscriptions and pending requests in componentWillUnmount to prevent memory leaks."
        ],
        replaceState: [
          "replaceState",
          "Refactor your code to use setState instead (see https://github.com/facebook/react/issues/3236)."
        ]
      };
      for (fnName in deprecatedAPIs)
        deprecatedAPIs.hasOwnProperty(fnName) && defineDeprecationWarning(fnName, deprecatedAPIs[fnName]);
      ComponentDummy.prototype = Component.prototype;
      deprecatedAPIs = PureComponent.prototype = new ComponentDummy();
      deprecatedAPIs.constructor = PureComponent;
      assign(deprecatedAPIs, Component.prototype);
      deprecatedAPIs.isPureReactComponent = true;
      var isArrayImpl = Array.isArray, REACT_CLIENT_REFERENCE = Symbol.for("react.client.reference"), ReactSharedInternals = {
        H: null,
        A: null,
        T: null,
        S: null,
        actQueue: null,
        asyncTransitions: 0,
        isBatchingLegacy: false,
        didScheduleLegacyUpdate: false,
        didUsePromise: false,
        thrownErrors: [],
        getCurrentStack: null,
        recentlyCreatedOwnerStacks: 0
      }, hasOwnProperty = Object.prototype.hasOwnProperty, createTask = console.createTask ? console.createTask : function() {
        return null;
      };
      deprecatedAPIs = {
        react_stack_bottom_frame: function(callStackForError) {
          return callStackForError();
        }
      };
      var specialPropKeyWarningShown, didWarnAboutOldJSXRuntime;
      var didWarnAboutElementRef = {};
      var unknownOwnerDebugStack = deprecatedAPIs.react_stack_bottom_frame.bind(
        deprecatedAPIs,
        UnknownOwner
      )();
      var unknownOwnerDebugTask = createTask(getTaskName(UnknownOwner));
      var didWarnAboutMaps = false, userProvidedKeyEscapeRegex = /\/+/g, reportGlobalError = "function" === typeof reportError ? reportError : function(error) {
        if ("object" === typeof window && "function" === typeof window.ErrorEvent) {
          var event = new window.ErrorEvent("error", {
            bubbles: true,
            cancelable: true,
            message: "object" === typeof error && null !== error && "string" === typeof error.message ? String(error.message) : String(error),
            error
          });
          if (!window.dispatchEvent(event)) return;
        } else if ("object" === typeof process && "function" === typeof process.emit) {
          process.emit("uncaughtException", error);
          return;
        }
        console.error(error);
      }, didWarnAboutMessageChannel = false, enqueueTaskImpl = null, actScopeDepth = 0, didWarnNoAwaitAct = false, isFlushing = false, queueSeveralMicrotasks = "function" === typeof queueMicrotask ? function(callback) {
        queueMicrotask(function() {
          return queueMicrotask(callback);
        });
      } : enqueueTask;
      deprecatedAPIs = Object.freeze({
        __proto__: null,
        c: function(size) {
          return resolveDispatcher().useMemoCache(size);
        }
      });
      var fnName = {
        map: mapChildren,
        forEach: function(children, forEachFunc, forEachContext) {
          mapChildren(
            children,
            function() {
              forEachFunc.apply(this, arguments);
            },
            forEachContext
          );
        },
        count: function(children) {
          var n = 0;
          mapChildren(children, function() {
            n++;
          });
          return n;
        },
        toArray: function(children) {
          return mapChildren(children, function(child) {
            return child;
          }) || [];
        },
        only: function(children) {
          if (!isValidElement(children))
            throw Error(
              "React.Children.only expected to receive a single React element child."
            );
          return children;
        }
      };
      exports.Activity = REACT_ACTIVITY_TYPE;
      exports.Children = fnName;
      exports.Component = Component;
      exports.Fragment = REACT_FRAGMENT_TYPE;
      exports.Profiler = REACT_PROFILER_TYPE;
      exports.PureComponent = PureComponent;
      exports.StrictMode = REACT_STRICT_MODE_TYPE;
      exports.Suspense = REACT_SUSPENSE_TYPE;
      exports.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = ReactSharedInternals;
      exports.__COMPILER_RUNTIME = deprecatedAPIs;
      exports.act = function(callback) {
        var prevActQueue = ReactSharedInternals.actQueue, prevActScopeDepth = actScopeDepth;
        actScopeDepth++;
        var queue = ReactSharedInternals.actQueue = null !== prevActQueue ? prevActQueue : [], didAwaitActCall = false;
        try {
          var result = callback();
        } catch (error) {
          ReactSharedInternals.thrownErrors.push(error);
        }
        if (0 < ReactSharedInternals.thrownErrors.length)
          throw popActScope(prevActQueue, prevActScopeDepth), callback = aggregateErrors(ReactSharedInternals.thrownErrors), ReactSharedInternals.thrownErrors.length = 0, callback;
        if (null !== result && "object" === typeof result && "function" === typeof result.then) {
          var thenable = result;
          queueSeveralMicrotasks(function() {
            didAwaitActCall || didWarnNoAwaitAct || (didWarnNoAwaitAct = true, console.error(
              "You called act(async () => ...) without await. This could lead to unexpected testing behaviour, interleaving multiple act calls and mixing their scopes. You should - await act(async () => ...);"
            ));
          });
          return {
            then: function(resolve, reject) {
              didAwaitActCall = true;
              thenable.then(
                function(returnValue) {
                  popActScope(prevActQueue, prevActScopeDepth);
                  if (0 === prevActScopeDepth) {
                    try {
                      flushActQueue(queue), enqueueTask(function() {
                        return recursivelyFlushAsyncActWork(
                          returnValue,
                          resolve,
                          reject
                        );
                      });
                    } catch (error$0) {
                      ReactSharedInternals.thrownErrors.push(error$0);
                    }
                    if (0 < ReactSharedInternals.thrownErrors.length) {
                      var _thrownError = aggregateErrors(
                        ReactSharedInternals.thrownErrors
                      );
                      ReactSharedInternals.thrownErrors.length = 0;
                      reject(_thrownError);
                    }
                  } else resolve(returnValue);
                },
                function(error) {
                  popActScope(prevActQueue, prevActScopeDepth);
                  0 < ReactSharedInternals.thrownErrors.length ? (error = aggregateErrors(
                    ReactSharedInternals.thrownErrors
                  ), ReactSharedInternals.thrownErrors.length = 0, reject(error)) : reject(error);
                }
              );
            }
          };
        }
        var returnValue$jscomp$0 = result;
        popActScope(prevActQueue, prevActScopeDepth);
        0 === prevActScopeDepth && (flushActQueue(queue), 0 !== queue.length && queueSeveralMicrotasks(function() {
          didAwaitActCall || didWarnNoAwaitAct || (didWarnNoAwaitAct = true, console.error(
            "A component suspended inside an `act` scope, but the `act` call was not awaited. When testing React components that depend on asynchronous data, you must await the result:\n\nawait act(() => ...)"
          ));
        }), ReactSharedInternals.actQueue = null);
        if (0 < ReactSharedInternals.thrownErrors.length)
          throw callback = aggregateErrors(ReactSharedInternals.thrownErrors), ReactSharedInternals.thrownErrors.length = 0, callback;
        return {
          then: function(resolve, reject) {
            didAwaitActCall = true;
            0 === prevActScopeDepth ? (ReactSharedInternals.actQueue = queue, enqueueTask(function() {
              return recursivelyFlushAsyncActWork(
                returnValue$jscomp$0,
                resolve,
                reject
              );
            })) : resolve(returnValue$jscomp$0);
          }
        };
      };
      exports.cache = function(fn) {
        return function() {
          return fn.apply(null, arguments);
        };
      };
      exports.cacheSignal = function() {
        return null;
      };
      exports.captureOwnerStack = function() {
        var getCurrentStack = ReactSharedInternals.getCurrentStack;
        return null === getCurrentStack ? null : getCurrentStack();
      };
      exports.cloneElement = function(element, config, children) {
        if (null === element || void 0 === element)
          throw Error(
            "The argument must be a React element, but you passed " + element + "."
          );
        var props = assign({}, element.props), key = element.key, owner = element._owner;
        if (null != config) {
          var JSCompiler_inline_result;
          a: {
            if (hasOwnProperty.call(config, "ref") && (JSCompiler_inline_result = Object.getOwnPropertyDescriptor(
              config,
              "ref"
            ).get) && JSCompiler_inline_result.isReactWarning) {
              JSCompiler_inline_result = false;
              break a;
            }
            JSCompiler_inline_result = void 0 !== config.ref;
          }
          JSCompiler_inline_result && (owner = getOwner());
          hasValidKey(config) && (checkKeyStringCoercion(config.key), key = "" + config.key);
          for (propName in config)
            !hasOwnProperty.call(config, propName) || "key" === propName || "__self" === propName || "__source" === propName || "ref" === propName && void 0 === config.ref || (props[propName] = config[propName]);
        }
        var propName = arguments.length - 2;
        if (1 === propName) props.children = children;
        else if (1 < propName) {
          JSCompiler_inline_result = Array(propName);
          for (var i = 0; i < propName; i++)
            JSCompiler_inline_result[i] = arguments[i + 2];
          props.children = JSCompiler_inline_result;
        }
        props = ReactElement(
          element.type,
          key,
          props,
          owner,
          element._debugStack,
          element._debugTask
        );
        for (key = 2; key < arguments.length; key++)
          validateChildKeys(arguments[key]);
        return props;
      };
      exports.createContext = function(defaultValue) {
        defaultValue = {
          $$typeof: REACT_CONTEXT_TYPE,
          _currentValue: defaultValue,
          _currentValue2: defaultValue,
          _threadCount: 0,
          Provider: null,
          Consumer: null
        };
        defaultValue.Provider = defaultValue;
        defaultValue.Consumer = {
          $$typeof: REACT_CONSUMER_TYPE,
          _context: defaultValue
        };
        defaultValue._currentRenderer = null;
        defaultValue._currentRenderer2 = null;
        return defaultValue;
      };
      exports.createElement = function(type, config, children) {
        for (var i = 2; i < arguments.length; i++)
          validateChildKeys(arguments[i]);
        i = {};
        var key = null;
        if (null != config)
          for (propName in didWarnAboutOldJSXRuntime || !("__self" in config) || "key" in config || (didWarnAboutOldJSXRuntime = true, console.warn(
            "Your app (or one of its dependencies) is using an outdated JSX transform. Update to the modern JSX transform for faster performance: https://react.dev/link/new-jsx-transform"
          )), hasValidKey(config) && (checkKeyStringCoercion(config.key), key = "" + config.key), config)
            hasOwnProperty.call(config, propName) && "key" !== propName && "__self" !== propName && "__source" !== propName && (i[propName] = config[propName]);
        var childrenLength = arguments.length - 2;
        if (1 === childrenLength) i.children = children;
        else if (1 < childrenLength) {
          for (var childArray = Array(childrenLength), _i = 0; _i < childrenLength; _i++)
            childArray[_i] = arguments[_i + 2];
          Object.freeze && Object.freeze(childArray);
          i.children = childArray;
        }
        if (type && type.defaultProps)
          for (propName in childrenLength = type.defaultProps, childrenLength)
            void 0 === i[propName] && (i[propName] = childrenLength[propName]);
        key && defineKeyPropWarningGetter(
          i,
          "function" === typeof type ? type.displayName || type.name || "Unknown" : type
        );
        var propName = 1e4 > ReactSharedInternals.recentlyCreatedOwnerStacks++;
        return ReactElement(
          type,
          key,
          i,
          getOwner(),
          propName ? Error("react-stack-top-frame") : unknownOwnerDebugStack,
          propName ? createTask(getTaskName(type)) : unknownOwnerDebugTask
        );
      };
      exports.createRef = function() {
        var refObject = { current: null };
        Object.seal(refObject);
        return refObject;
      };
      exports.forwardRef = function(render) {
        null != render && render.$$typeof === REACT_MEMO_TYPE ? console.error(
          "forwardRef requires a render function but received a `memo` component. Instead of forwardRef(memo(...)), use memo(forwardRef(...))."
        ) : "function" !== typeof render ? console.error(
          "forwardRef requires a render function but was given %s.",
          null === render ? "null" : typeof render
        ) : 0 !== render.length && 2 !== render.length && console.error(
          "forwardRef render functions accept exactly two parameters: props and ref. %s",
          1 === render.length ? "Did you forget to use the ref parameter?" : "Any additional parameter will be undefined."
        );
        null != render && null != render.defaultProps && console.error(
          "forwardRef render functions do not support defaultProps. Did you accidentally pass a React component?"
        );
        var elementType = { $$typeof: REACT_FORWARD_REF_TYPE, render }, ownName;
        Object.defineProperty(elementType, "displayName", {
          enumerable: false,
          configurable: true,
          get: function() {
            return ownName;
          },
          set: function(name) {
            ownName = name;
            render.name || render.displayName || (Object.defineProperty(render, "name", { value: name }), render.displayName = name);
          }
        });
        return elementType;
      };
      exports.isValidElement = isValidElement;
      exports.lazy = function(ctor) {
        ctor = { _status: -1, _result: ctor };
        var lazyType = {
          $$typeof: REACT_LAZY_TYPE,
          _payload: ctor,
          _init: lazyInitializer
        }, ioInfo = {
          name: "lazy",
          start: -1,
          end: -1,
          value: null,
          owner: null,
          debugStack: Error("react-stack-top-frame"),
          debugTask: console.createTask ? console.createTask("lazy()") : null
        };
        ctor._ioInfo = ioInfo;
        lazyType._debugInfo = [{ awaited: ioInfo }];
        return lazyType;
      };
      exports.memo = function(type, compare) {
        null == type && console.error(
          "memo: The first argument must be a component. Instead received: %s",
          null === type ? "null" : typeof type
        );
        compare = {
          $$typeof: REACT_MEMO_TYPE,
          type,
          compare: void 0 === compare ? null : compare
        };
        var ownName;
        Object.defineProperty(compare, "displayName", {
          enumerable: false,
          configurable: true,
          get: function() {
            return ownName;
          },
          set: function(name) {
            ownName = name;
            type.name || type.displayName || (Object.defineProperty(type, "name", { value: name }), type.displayName = name);
          }
        });
        return compare;
      };
      exports.startTransition = function(scope) {
        var prevTransition = ReactSharedInternals.T, currentTransition = {};
        currentTransition._updatedFibers = /* @__PURE__ */ new Set();
        ReactSharedInternals.T = currentTransition;
        try {
          var returnValue = scope(), onStartTransitionFinish = ReactSharedInternals.S;
          null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
          "object" === typeof returnValue && null !== returnValue && "function" === typeof returnValue.then && (ReactSharedInternals.asyncTransitions++, returnValue.then(releaseAsyncTransition, releaseAsyncTransition), returnValue.then(noop, reportGlobalError));
        } catch (error) {
          reportGlobalError(error);
        } finally {
          null === prevTransition && currentTransition._updatedFibers && (scope = currentTransition._updatedFibers.size, currentTransition._updatedFibers.clear(), 10 < scope && console.warn(
            "Detected a large number of updates inside startTransition. If this is due to a subscription please re-write it to use React provided hooks. Otherwise concurrent mode guarantees are off the table."
          )), null !== prevTransition && null !== currentTransition.types && (null !== prevTransition.types && prevTransition.types !== currentTransition.types && console.error(
            "We expected inner Transitions to have transferred the outer types set and that you cannot add to the outer Transition while inside the inner.This is a bug in React."
          ), prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
        }
      };
      exports.unstable_useCacheRefresh = function() {
        return resolveDispatcher().useCacheRefresh();
      };
      exports.use = function(usable) {
        return resolveDispatcher().use(usable);
      };
      exports.useActionState = function(action, initialState, permalink) {
        return resolveDispatcher().useActionState(
          action,
          initialState,
          permalink
        );
      };
      exports.useCallback = function(callback, deps) {
        return resolveDispatcher().useCallback(callback, deps);
      };
      exports.useContext = function(Context) {
        var dispatcher = resolveDispatcher();
        Context.$$typeof === REACT_CONSUMER_TYPE && console.error(
          "Calling useContext(Context.Consumer) is not supported and will cause bugs. Did you mean to call useContext(Context) instead?"
        );
        return dispatcher.useContext(Context);
      };
      exports.useDebugValue = function(value, formatterFn) {
        return resolveDispatcher().useDebugValue(value, formatterFn);
      };
      exports.useDeferredValue = function(value, initialValue) {
        return resolveDispatcher().useDeferredValue(value, initialValue);
      };
      exports.useEffect = function(create, deps) {
        null == create && console.warn(
          "React Hook useEffect requires an effect callback. Did you forget to pass a callback to the hook?"
        );
        return resolveDispatcher().useEffect(create, deps);
      };
      exports.useEffectEvent = function(callback) {
        return resolveDispatcher().useEffectEvent(callback);
      };
      exports.useId = function() {
        return resolveDispatcher().useId();
      };
      exports.useImperativeHandle = function(ref, create, deps) {
        return resolveDispatcher().useImperativeHandle(ref, create, deps);
      };
      exports.useInsertionEffect = function(create, deps) {
        null == create && console.warn(
          "React Hook useInsertionEffect requires an effect callback. Did you forget to pass a callback to the hook?"
        );
        return resolveDispatcher().useInsertionEffect(create, deps);
      };
      exports.useLayoutEffect = function(create, deps) {
        null == create && console.warn(
          "React Hook useLayoutEffect requires an effect callback. Did you forget to pass a callback to the hook?"
        );
        return resolveDispatcher().useLayoutEffect(create, deps);
      };
      exports.useMemo = function(create, deps) {
        return resolveDispatcher().useMemo(create, deps);
      };
      exports.useOptimistic = function(passthrough, reducer) {
        return resolveDispatcher().useOptimistic(passthrough, reducer);
      };
      exports.useReducer = function(reducer, initialArg, init) {
        return resolveDispatcher().useReducer(reducer, initialArg, init);
      };
      exports.useRef = function(initialValue) {
        return resolveDispatcher().useRef(initialValue);
      };
      exports.useState = function(initialState) {
        return resolveDispatcher().useState(initialState);
      };
      exports.useSyncExternalStore = function(subscribe, getSnapshot, getServerSnapshot) {
        return resolveDispatcher().useSyncExternalStore(
          subscribe,
          getSnapshot,
          getServerSnapshot
        );
      };
      exports.useTransition = function() {
        return resolveDispatcher().useTransition();
      };
      exports.version = "19.2.3";
      "undefined" !== typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ && "function" === typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.registerInternalModuleStop && __REACT_DEVTOOLS_GLOBAL_HOOK__.registerInternalModuleStop(Error());
    })();
  }
});

// node_modules/react/index.js
var require_react = __commonJS({
  "node_modules/react/index.js"(exports, module) {
    "use strict";
    if (process.env.NODE_ENV === "production") {
      module.exports = require_react_production();
    } else {
      module.exports = require_react_development();
    }
  }
});

// src/features/xensonar/audio/entrophonWaveAdmission.ts
var entrophonRuntimeByContext = /* @__PURE__ */ new WeakMap();
function getEntrophonRuntime(ctx) {
  let state = entrophonRuntimeByContext.get(ctx);
  if (!state) {
    state = { activeEntrophonWaveVoiceCost: 0, recentEntrophonWaveStarts: [] };
    entrophonRuntimeByContext.set(ctx, state);
  }
  return state;
}
var ENTROPHON_WAVE_ACTIVE_COST_DENOMINATOR = 22;
var ENTROPHON_WAVE_RECENT_COST_DENOMINATOR = 18;
var ENTROPHON_WAVE_RECENT_START_DENOMINATOR = 4;
var ENTROPHON_WAVE_RECENT_WINDOW_MS = 58;
var ENTROPHON_WAVE_CHORD_WINDOW_MS = 22;
var clampNumber = (value, min, max) => Math.max(min, Math.min(max, value));
var readRuntimeNowMs = () => typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
function pruneRecentEntrophonWaveStarts(state, nowMs) {
  const recentEntrophonWaveStarts = state.recentEntrophonWaveStarts;
  const oldest = nowMs - ENTROPHON_WAVE_RECENT_WINDOW_MS;
  let expired = 0;
  while (expired < recentEntrophonWaveStarts.length && recentEntrophonWaveStarts[expired].atMs < oldest) expired++;
  if (expired) recentEntrophonWaveStarts.splice(0, expired);
}
function sumRecentEntrophonWaveCost(state, nowMs, windowMs) {
  const cutoff = nowMs - windowMs;
  return state.recentEntrophonWaveStarts.reduce((sum, entry) => entry.atMs >= cutoff ? sum + entry.cost : sum, 0);
}
function countRecentEntrophonWaveStarts(state, nowMs, windowMs) {
  const cutoff = nowMs - windowMs;
  return state.recentEntrophonWaveStarts.reduce((sum, entry) => entry.atMs >= cutoff ? sum + 1 : sum, 0);
}
function resolveEntrophonWaveRuntimePressure(state, nowMs) {
  pruneRecentEntrophonWaveStarts(state, nowMs);
  const activePressure = state.activeEntrophonWaveVoiceCost / ENTROPHON_WAVE_ACTIVE_COST_DENOMINATOR;
  const recentCostPressure = sumRecentEntrophonWaveCost(state, nowMs, ENTROPHON_WAVE_RECENT_WINDOW_MS) / ENTROPHON_WAVE_RECENT_COST_DENOMINATOR;
  const recentStartPressure = countRecentEntrophonWaveStarts(state, nowMs, ENTROPHON_WAVE_CHORD_WINDOW_MS) / ENTROPHON_WAVE_RECENT_START_DENOMINATOR;
  return clampNumber(Math.max(activePressure, recentCostPressure, recentStartPressure), 0, 1.75);
}
function rememberEntrophonWaveStart(args) {
  const atMs = args.nowMs ?? readRuntimeNowMs();
  pruneRecentEntrophonWaveStarts(args.state, atMs);
  args.state.recentEntrophonWaveStarts.push({
    atMs,
    cost: Math.max(0, args.cost)
  });
}
function shouldRejectEntrophonWaveForChordBurst(args) {
  const chordStarts = countRecentEntrophonWaveStarts(args.state, args.nowMs, ENTROPHON_WAVE_CHORD_WINDOW_MS);
  if (args.pressure >= 1.08 && args.prominence < 0.92) return true;
  if (args.pressure >= 0.82 && args.prominence < 0.62) return true;
  if (chordStarts >= 2 && args.offsetSec > 2e-3 && args.prominence < 0.78) return true;
  if (chordStarts >= 4 && args.offsetSec > 0 && args.prominence < 0.96) return true;
  return false;
}
function resolveEntrophonWavePressureGainScale(pressure) {
  if (pressure >= 0.82) return 0.46;
  if (pressure >= 0.58) return 0.58;
  if (pressure >= 0.36) return 0.72;
  if (pressure >= 0.18) return 0.86;
  return 1;
}
function chooseEntrophonOscillatorFrequencies(microVoice, pressure) {
  const baseLimit = pressure >= 0.5 ? 1 : pressure >= 0.32 ? 2 : pressure >= 0.18 ? Math.min(3, microVoice.oscillatorFreqs.length) : microVoice.oscillatorFreqs.length;
  const colorLimit = pressure >= 0.22 ? 0 : pressure >= 0.1 ? 1 : microVoice.colorFreqs.length;
  const delayScale = pressure >= 0.2 ? 0 : pressure >= 0.12 ? 0.25 : pressure >= 0.06 ? 0.62 : 1;
  return {
    // Preserve pitch centre under reduction; the former prefix selected only flat voices.
    baseFreqs: baseLimit >= microVoice.oscillatorFreqs.length ? microVoice.oscillatorFreqs : baseLimit === 1 ? [microVoice.tunedFreq] : Array.from({ length: baseLimit }, (_, i) => {
      const low = microVoice.oscillatorFreqs[0];
      const high = microVoice.oscillatorFreqs[microVoice.oscillatorFreqs.length - 1];
      return low * Math.pow(high / low, i / (baseLimit - 1));
    }),
    colorFreqs: microVoice.colorFreqs.slice(0, Math.max(0, colorLimit)),
    delayScale,
    pressure
  };
}
function estimateEntrophonWaveRuntimeCost(args) {
  return args.oscillatorCount + (args.delayActive ? 1.35 : 0);
}

// src/core/audio/audioPressureMap.ts
var SOURCES = [
  "root-follow-material-grain",
  "root-follow-sample-grain",
  "resident-elastic-grain",
  "particle-synth-tone",
  "particle-sample-tone",
  "resident-synth-tone",
  "resident-sample-tone",
  "room3-body-exciter",
  "scheduled-tone-oscillator",
  "noise-accent-buffer",
  "unknown"
];
var KINDS = [
  "buffer-source-start",
  "oscillator-start",
  "gain-node-create",
  "filter-node-create",
  "voice-admitted",
  "voice-deferred",
  "voice-rejected",
  "async-sample-late-start",
  "late-grain-dropped",
  "gate-open",
  "gate-close",
  "cleanup"
];
var ACTIONS = [
  "flush-reduced-to-5",
  "flush-reduced-to-4",
  "resident-reduced-to-1",
  "overflow-deferred",
  "transient-reduced-event",
  "transient-dropped-voice",
  "transient-send-gated",
  "root-follow-late-slice-resync",
  "keyboard-input-gliss-coalesced",
  "keyboard-input-wave-preview-suppressed",
  "keyboard-input-gliss-soft-attack",
  "keyboard-input-gliss-body-preserved",
  "keyboard-input-global-lane-protected",
  "keyboard-input-hold-repeat-coalesced",
  "keyboard-input-audio-ready-latched",
  "wave-starter-lane-admitted",
  "wave-starter-lane-essential",
  "wave-starter-lane-rejected",
  "wave-starter-lane-space-routed",
  "wave-starter-lane-deferred",
  "wave-starter-lane-flushed",
  "wave-starter-lane-micro-released",
  "wave-starter-lane-stale-dropped",
  "stable-rhythm-shadow-plan-built",
  "stable-rhythm-shadow-plan-empty",
  "stable-rhythm-shadow-plan-fault",
  "stationary-stale-dropped",
  "stable-rhythm-prefill-resynced",
  "stable-rhythm-prefill-capped",
  "stable-rhythm-beat-protection-armed",
  "stable-rhythm-protected-prefill-window",
  "stable-rhythm-wellenstarter-pulse-throttled-for-beat",
  "safe-envelope-stale-dropped",
  "safe-envelope-catchup-ramped",
  "safe-envelope-anchored"
];
var DEFAULT_BUCKET_MS = 250;
var BUCKET_COUNT = 24;
function nowPerfMs() {
  return typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
}
function emptySourceRecord() {
  return {
    "root-follow-material-grain": 0,
    "root-follow-sample-grain": 0,
    "resident-elastic-grain": 0,
    "particle-synth-tone": 0,
    "particle-sample-tone": 0,
    "resident-synth-tone": 0,
    "resident-sample-tone": 0,
    "room3-body-exciter": 0,
    "scheduled-tone-oscillator": 0,
    "noise-accent-buffer": 0,
    unknown: 0
  };
}
function emptyKindRecord() {
  return {
    "buffer-source-start": 0,
    "oscillator-start": 0,
    "gain-node-create": 0,
    "filter-node-create": 0,
    "voice-admitted": 0,
    "voice-deferred": 0,
    "voice-rejected": 0,
    "async-sample-late-start": 0,
    "late-grain-dropped": 0,
    "gate-open": 0,
    "gate-close": 0,
    cleanup: 0
  };
}
function emptyActionRecord() {
  return {
    "flush-reduced-to-5": 0,
    "flush-reduced-to-4": 0,
    "resident-reduced-to-1": 0,
    "overflow-deferred": 0,
    "transient-reduced-event": 0,
    "transient-dropped-voice": 0,
    "transient-send-gated": 0,
    "root-follow-late-slice-resync": 0,
    "keyboard-input-gliss-coalesced": 0,
    "keyboard-input-wave-preview-suppressed": 0,
    "keyboard-input-gliss-soft-attack": 0,
    "keyboard-input-gliss-body-preserved": 0,
    "keyboard-input-global-lane-protected": 0,
    "keyboard-input-hold-repeat-coalesced": 0,
    "root-follow-input-rate-limited": 0,
    "root-follow-input-freeze-last-valid": 0,
    "keyboard-input-audio-ready-latched": 0,
    "wave-starter-lane-admitted": 0,
    "wave-starter-lane-essential": 0,
    "wave-starter-lane-rejected": 0,
    "wave-starter-lane-space-routed": 0,
    "wave-starter-lane-deferred": 0,
    "wave-starter-lane-flushed": 0,
    "wave-starter-lane-micro-released": 0,
    "wave-starter-lane-stale-dropped": 0,
    "stable-rhythm-shadow-plan-built": 0,
    "stable-rhythm-shadow-plan-empty": 0,
    "stable-rhythm-shadow-plan-fault": 0,
    "stationary-stale-dropped": 0,
    "stable-rhythm-prefill-resynced": 0,
    "stable-rhythm-prefill-capped": 0,
    "stable-rhythm-beat-protection-armed": 0,
    "stable-rhythm-protected-prefill-window": 0,
    "stable-rhythm-wellenstarter-pulse-throttled-for-beat": 0,
    "safe-envelope-stale-dropped": 0,
    "safe-envelope-catchup-ramped": 0,
    "safe-envelope-anchored": 0
  };
}
function makeHighWaterMarks(sincePerfMs = nowPerfMs()) {
  return {
    sincePerfMs,
    updatedAtPerfMs: null,
    peakPressureScore: 0,
    peakBufferSourcesStartedPerSecond: 0,
    peakOscillatorsStartedPerSecond: 0,
    peakRootFollowMaterialGrainsPerSecond: 0,
    peakRootFollowSampleGrainsPerSecond: 0,
    peakResidentElasticGrainsPerSecond: 0,
    peakScheduledToneOscillatorsPerSecond: 0,
    peakVoiceDeferredPerSecond: 0,
    peakVoiceRejectedPerSecond: 0,
    peakAsyncSampleLateStartsPerSecond: 0,
    peakLateGrainsDroppedPerSecond: 0,
    peakDominantSource: "quiet"
  };
}
function makeBucket(startMs = Number.NEGATIVE_INFINITY) {
  return {
    startMs,
    bySource: emptySourceRecord(),
    byKind: emptyKindRecord(),
    actions: emptyActionRecord()
  };
}
var buckets = Array.from({ length: BUCKET_COUNT }, () => makeBucket());
var lastBucketStartMs = Number.NEGATIVE_INFINITY;
var highWaterMarks = makeHighWaterMarks();
var adaptiveActionTotals = emptyActionRecord();
function classifyDominantSource(snapshotLike) {
  const candidates = [
    ["root-follow-material-grains", Math.max(snapshotLike.rootFollowMaterialGrainsPerSecond / 520, snapshotLike.lateGrainsDroppedPerSecond / 72)],
    ["root-follow-sample-grains", snapshotLike.rootFollowSampleGrainsPerSecond / 420],
    ["resident-elastic-grains", snapshotLike.residentElasticGrainsPerSecond / 360],
    ["scheduled-oscillators", snapshotLike.scheduledToneOscillatorsPerSecond / 96],
    ["particle-resident-admission", (snapshotLike.particleSynthVoicesPerSecond + snapshotLike.residentSynthVoicesPerSecond + snapshotLike.voiceDeferredPerSecond * 0.7 + snapshotLike.voiceRejectedPerSecond) / 72],
    ["body-exciter", snapshotLike.room3BodyExciterVoicesPerSecond / 48],
    ["async-sample-loading", snapshotLike.asyncSampleLateStartsPerSecond / 8]
  ];
  const sorted = candidates.sort((a, b) => b[1] - a[1]);
  const [dominant, score] = sorted[0] ?? ["quiet", 0];
  const second = sorted[1]?.[1] ?? 0;
  if (score < 0.12) return "quiet";
  if (second > 0.75 * score && second > 0.16) return "mixed";
  return dominant;
}
function updateHighWaterMarks(snapshot) {
  const perfNowMs = nowPerfMs();
  const previousPeak = highWaterMarks.peakPressureScore;
  highWaterMarks.peakPressureScore = Math.max(highWaterMarks.peakPressureScore, snapshot.pressureScore);
  highWaterMarks.peakBufferSourcesStartedPerSecond = Math.max(highWaterMarks.peakBufferSourcesStartedPerSecond, snapshot.bufferSourcesStartedPerSecond);
  highWaterMarks.peakOscillatorsStartedPerSecond = Math.max(highWaterMarks.peakOscillatorsStartedPerSecond, snapshot.oscillatorsStartedPerSecond);
  highWaterMarks.peakRootFollowMaterialGrainsPerSecond = Math.max(highWaterMarks.peakRootFollowMaterialGrainsPerSecond, snapshot.rootFollowMaterialGrainsPerSecond);
  highWaterMarks.peakRootFollowSampleGrainsPerSecond = Math.max(highWaterMarks.peakRootFollowSampleGrainsPerSecond, snapshot.rootFollowSampleGrainsPerSecond);
  highWaterMarks.peakResidentElasticGrainsPerSecond = Math.max(highWaterMarks.peakResidentElasticGrainsPerSecond, snapshot.residentElasticGrainsPerSecond);
  highWaterMarks.peakScheduledToneOscillatorsPerSecond = Math.max(highWaterMarks.peakScheduledToneOscillatorsPerSecond, snapshot.scheduledToneOscillatorsPerSecond);
  highWaterMarks.peakVoiceDeferredPerSecond = Math.max(highWaterMarks.peakVoiceDeferredPerSecond, snapshot.voiceDeferredPerSecond);
  highWaterMarks.peakVoiceRejectedPerSecond = Math.max(highWaterMarks.peakVoiceRejectedPerSecond, snapshot.voiceRejectedPerSecond);
  highWaterMarks.peakAsyncSampleLateStartsPerSecond = Math.max(highWaterMarks.peakAsyncSampleLateStartsPerSecond, snapshot.asyncSampleLateStartsPerSecond);
  highWaterMarks.peakLateGrainsDroppedPerSecond = Math.max(highWaterMarks.peakLateGrainsDroppedPerSecond, snapshot.lateGrainsDroppedPerSecond);
  if (snapshot.pressureScore >= previousPeak) highWaterMarks.peakDominantSource = snapshot.dominantSource;
  highWaterMarks.updatedAtPerfMs = perfNowMs;
}
function resetBucket(bucket, startMs) {
  if (Number.isFinite(bucket.startMs)) {
    const frozen = makeSnapshotFromRecords(bucket.bySource, bucket.byKind, DEFAULT_BUCKET_MS, false);
    updateHighWaterMarks(frozen);
  }
  bucket.startMs = startMs;
  for (const source of SOURCES) bucket.bySource[source] = 0;
  for (const kind of KINDS) bucket.byKind[kind] = 0;
  for (const action of ACTIONS) bucket.actions[action] = 0;
}
function bucketStartFor(perfNowMs, bucketMs = DEFAULT_BUCKET_MS) {
  return Math.floor(perfNowMs / bucketMs) * bucketMs;
}
function getWritableBucket(perfNowMs) {
  const startMs = bucketStartFor(perfNowMs);
  const index = Math.floor(startMs / DEFAULT_BUCKET_MS) % BUCKET_COUNT;
  const bucket = buckets[index];
  if (bucket.startMs !== startMs) resetBucket(bucket, startMs);
  lastBucketStartMs = Math.max(lastBucketStartMs, startMs);
  return bucket;
}
function recordAudioPressureCount(source, kind, count = 1) {
  if (!Number.isFinite(count) || count <= 0) return;
  const safeCount = Math.min(1e4, Math.max(0, count));
  const bucket = getWritableBucket(nowPerfMs());
  bucket.bySource[source] = (bucket.bySource[source] ?? 0) + safeCount;
  bucket.byKind[kind] = (bucket.byKind[kind] ?? 0) + safeCount;
}
function recordAudioPressureAdaptiveAction(action, count = 1) {
  if (!Number.isFinite(count) || count <= 0) return;
  const safeCount = Math.min(1e4, Math.max(0, count));
  const bucket = getWritableBucket(nowPerfMs());
  bucket.actions[action] = (bucket.actions[action] ?? 0) + safeCount;
  adaptiveActionTotals[action] = (adaptiveActionTotals[action] ?? 0) + safeCount;
}
function partialNonZero(input) {
  const out = {};
  Object.entries(input).forEach(([key, value]) => {
    if (typeof value === "number" && value > 0) {
      out[key] = value;
    }
  });
  return out;
}
function rate(count, seconds) {
  return seconds > 0 ? count / seconds : 0;
}
function makeSnapshotFromRecords(bySource, byKind, windowMs, exposePartialRecords) {
  const seconds = windowMs / 1e3;
  const rootFollowMaterialGrainsPerSecond = rate(bySource["root-follow-material-grain"], seconds);
  const rootFollowSampleGrainsPerSecond = rate(bySource["root-follow-sample-grain"], seconds);
  const residentElasticGrainsPerSecond = rate(bySource["resident-elastic-grain"], seconds);
  const particleSynthVoicesPerSecond = rate(bySource["particle-synth-tone"], seconds);
  const particleSampleVoicesPerSecond = rate(bySource["particle-sample-tone"], seconds);
  const residentSynthVoicesPerSecond = rate(bySource["resident-synth-tone"], seconds);
  const residentSampleVoicesPerSecond = rate(bySource["resident-sample-tone"], seconds);
  const room3BodyExciterVoicesPerSecond = rate(bySource["room3-body-exciter"], seconds);
  const scheduledToneOscillatorsPerSecond = rate(bySource["scheduled-tone-oscillator"], seconds);
  const noiseAccentBuffersPerSecond = rate(bySource["noise-accent-buffer"], seconds);
  const bufferSourcesStartedPerSecond = rate(byKind["buffer-source-start"], seconds);
  const oscillatorsStartedPerSecond = rate(byKind["oscillator-start"], seconds);
  const gainNodesCreatedPerSecond = rate(byKind["gain-node-create"], seconds);
  const filterNodesCreatedPerSecond = rate(byKind["filter-node-create"], seconds);
  const voiceAdmittedPerSecond = rate(byKind["voice-admitted"], seconds);
  const voiceDeferredPerSecond = rate(byKind["voice-deferred"], seconds);
  const voiceRejectedPerSecond = rate(byKind["voice-rejected"], seconds);
  const asyncSampleLateStartsPerSecond = rate(byKind["async-sample-late-start"], seconds);
  const lateGrainsDroppedPerSecond = rate(byKind["late-grain-dropped"], seconds);
  const pressureScore = Math.round(
    bufferSourcesStartedPerSecond * 0.42 + oscillatorsStartedPerSecond * 0.34 + room3BodyExciterVoicesPerSecond * 0.22 + voiceDeferredPerSecond * 0.18 + asyncSampleLateStartsPerSecond * 0.28 + lateGrainsDroppedPerSecond * 0.18
  );
  const dominantSource = classifyDominantSource({
    rootFollowMaterialGrainsPerSecond,
    rootFollowSampleGrainsPerSecond,
    residentElasticGrainsPerSecond,
    scheduledToneOscillatorsPerSecond,
    particleSynthVoicesPerSecond,
    residentSynthVoicesPerSecond,
    room3BodyExciterVoicesPerSecond,
    asyncSampleLateStartsPerSecond,
    lateGrainsDroppedPerSecond,
    voiceDeferredPerSecond,
    voiceRejectedPerSecond
  });
  return {
    windowMs,
    bucketMs: DEFAULT_BUCKET_MS,
    pressureScore,
    dominantSource,
    bufferSourcesStartedPerSecond,
    oscillatorsStartedPerSecond,
    gainNodesCreatedPerSecond,
    filterNodesCreatedPerSecond,
    voiceAdmittedPerSecond,
    voiceDeferredPerSecond,
    voiceRejectedPerSecond,
    asyncSampleLateStartsPerSecond,
    lateGrainsDroppedPerSecond,
    rootFollowMaterialGrainsPerSecond,
    rootFollowSampleGrainsPerSecond,
    residentElasticGrainsPerSecond,
    particleSynthVoicesPerSecond,
    particleSampleVoicesPerSecond,
    residentSynthVoicesPerSecond,
    residentSampleVoicesPerSecond,
    room3BodyExciterVoicesPerSecond,
    scheduledToneOscillatorsPerSecond,
    noiseAccentBuffersPerSecond,
    bySource: exposePartialRecords ? partialNonZero(bySource) : {},
    byKind: exposePartialRecords ? partialNonZero(byKind) : {}
  };
}
function snapshotAudioPressureMap(windowMs = 1e3) {
  const safeWindowMs = Math.max(DEFAULT_BUCKET_MS, Math.min(6e3, windowMs));
  const perfNowMs = nowPerfMs();
  const minStartMs = perfNowMs - safeWindowMs;
  const bySource = emptySourceRecord();
  const byKind = emptyKindRecord();
  for (const bucket of buckets) {
    if (!Number.isFinite(bucket.startMs) || bucket.startMs < minStartMs) continue;
    for (const source of SOURCES) bySource[source] += bucket.bySource[source] ?? 0;
    for (const kind of KINDS) byKind[kind] += bucket.byKind[kind] ?? 0;
  }
  const snapshot = makeSnapshotFromRecords(bySource, byKind, safeWindowMs, true);
  updateHighWaterMarks(snapshot);
  return snapshot;
}
function resolveAudioPressureBiasFromSnapshot(snapshot) {
  const rootFollowGrainPressure = Math.max(
    snapshot.rootFollowMaterialGrainsPerSecond / 520,
    snapshot.rootFollowSampleGrainsPerSecond / 420
  );
  const residentElasticPressure = snapshot.residentElasticGrainsPerSecond / 360;
  const granularPressure = Math.max(rootFollowGrainPressure, residentElasticPressure);
  const oscillatorPressure = (snapshot.scheduledToneOscillatorsPerSecond + snapshot.noiseAccentBuffersPerSecond * 1.15) / 125;
  const admissionPressure = (snapshot.voiceDeferredPerSecond * 0.7 + snapshot.voiceRejectedPerSecond * 0.9) / 125;
  const sampleLatePressure = snapshot.asyncSampleLateStartsPerSecond / 18;
  const clamp01 = (value) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const pressureBias = clamp01(Math.max(
    oscillatorPressure + admissionPressure,
    granularPressure * 0.34 + (oscillatorPressure + admissionPressure) * 0.72,
    sampleLatePressure * 0.7 + (oscillatorPressure + admissionPressure) * 0.4
  ));
  return {
    pressureBias,
    dominantSource: snapshot.dominantSource,
    rootFollowGrainPressure: clamp01(rootFollowGrainPressure),
    residentElasticPressure: clamp01(residentElasticPressure),
    oscillatorPressure: clamp01(oscillatorPressure),
    admissionPressure: clamp01(admissionPressure),
    sampleLatePressure: clamp01(sampleLatePressure)
  };
}
function getAudioPressureHighWaterMarks() {
  return { ...highWaterMarks };
}
function getAudioPressureAdaptiveActionCounters() {
  return { ...adaptiveActionTotals };
}
function resetAudioPressureMap() {
  for (const bucket of buckets) resetBucket(bucket, Number.NEGATIVE_INFINITY);
  lastBucketStartMs = Number.NEGATIVE_INFINITY;
}
function resetAudioPressureWitness() {
  resetAudioPressureMap();
  highWaterMarks = makeHighWaterMarks();
  adaptiveActionTotals = emptyActionRecord();
}
function snapshotAudioPressureWitness() {
  const snapshot750ms = snapshotAudioPressureMap(750);
  const snapshot2000ms = snapshotAudioPressureMap(2e3);
  const snapshot6000ms = snapshotAudioPressureMap(6e3);
  const calibration = resolveAudioPressureBiasFromSnapshot(snapshot750ms);
  const notes = [];
  if (snapshot750ms.dominantSource === "quiet") notes.push("quiet: no relevant pressure recorded in the current witness window");
  if (snapshot750ms.dominantSource === "mixed") notes.push("mixed: more than one pressure family is close to the current peak");
  if (adaptiveActionTotals["flush-reduced-to-4"] + adaptiveActionTotals["flush-reduced-to-5"] === 0) {
    notes.push("adaptive-admission: no flush reduction has been observed since the last reset");
  }
  if (snapshot750ms.asyncSampleLateStartsPerSecond > 0) notes.push("sample-loading: late sample starts were observed");
  if (snapshot750ms.lateGrainsDroppedPerSecond > 0 || adaptiveActionTotals["root-follow-late-slice-resync"] > 0) notes.push("root-follow: late granular scheduling was observed and guarded");
  return {
    snapshot750ms,
    snapshot2000ms,
    snapshot6000ms,
    highWaterMarks: getAudioPressureHighWaterMarks(),
    adaptiveActions: getAudioPressureAdaptiveActionCounters(),
    calibration,
    notes
  };
}
function installAudioPressureWitnessWindowHooks() {
  if (typeof window === "undefined") return;
  window.__xensonarAudioPressureWitness = snapshotAudioPressureWitness;
  window.__xensonarResetAudioPressurePeaks = resetAudioPressureWitness;
}
installAudioPressureWitnessWindowHooks();

// src/core/audio/safeAudioScheduling.ts
var SAFE_AUDIO_SCHEDULE_PADDING_SEC = 5e-3;
var SAFE_AUDIO_MIN_GAIN = 1e-4;
var SAFE_AUDIO_MIN_RAMP_SEC = 35e-4;
function finiteNumber(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}
function clampAudioParamValue(value, fallback = SAFE_AUDIO_MIN_GAIN) {
  const next = finiteNumber(value, fallback);
  return Math.max(SAFE_AUDIO_MIN_GAIN, next);
}
function isAudioEventValid(audioCtx, intendedStartTime, maxLatenessSec) {
  const intended = finiteNumber(intendedStartTime, audioCtx.currentTime);
  const maxLate = Math.max(0, finiteNumber(maxLatenessSec, 0));
  return audioCtx.currentTime <= intended + maxLate;
}
function resolveSafeAudioStartTime(args) {
  const { audioCtx } = args;
  const intendedStartTime = finiteNumber(args.intendedStartTime, audioCtx.currentTime);
  const minLeadSec = Math.max(1e-3, finiteNumber(args.minLeadSec ?? SAFE_AUDIO_SCHEDULE_PADDING_SEC, SAFE_AUDIO_SCHEDULE_PADDING_SEC));
  const now = audioCtx.currentTime;
  const safeStartTime = Math.max(intendedStartTime, now + minLeadSec);
  const latenessSec = Math.max(0, now - intendedStartTime);
  const maxLatenessSec = args.maxLatenessSec;
  const isValid = maxLatenessSec === void 0 || isAudioEventValid(audioCtx, intendedStartTime, maxLatenessSec);
  return {
    isValid,
    intendedStartTime,
    safeStartTime,
    latenessSec
  };
}
function safeApplyAttack(args) {
  const {
    param,
    audioCtx,
    intendedStartTime,
    peakValue
  } = args;
  const baseValue = clampAudioParamValue(args.baseValue ?? SAFE_AUDIO_MIN_GAIN);
  const attackDurationSec = Math.max(1e-3, finiteNumber(args.attackDurationSec, SAFE_AUDIO_MIN_RAMP_SEC));
  const minCatchUpRampSec = Math.max(15e-4, finiteNumber(args.minCatchUpRampSec ?? SAFE_AUDIO_MIN_RAMP_SEC, SAFE_AUDIO_MIN_RAMP_SEC));
  const start = resolveSafeAudioStartTime({ audioCtx, intendedStartTime, minLeadSec: args.minLeadSec });
  const intendedPeakTime = finiteNumber(intendedStartTime, audioCtx.currentTime) + attackDurationSec;
  const usedCatchUpRamp = start.safeStartTime >= intendedPeakTime;
  const actualPeakTime = usedCatchUpRamp ? start.safeStartTime + minCatchUpRampSec : intendedPeakTime;
  try {
    param.cancelScheduledValues(start.safeStartTime);
  } catch {
  }
  param.setValueAtTime(baseValue, start.safeStartTime);
  param.linearRampToValueAtTime(clampAudioParamValue(peakValue), actualPeakTime);
  return {
    ...start,
    actualPeakTime,
    attackDurationSec,
    usedCatchUpRamp
  };
}
function safeApplyExponentialRelease(args) {
  const {
    param,
    audioCtx
  } = args;
  const baseValue = clampAudioParamValue(args.baseValue ?? SAFE_AUDIO_MIN_GAIN);
  const startValue = clampAudioParamValue(args.startValue ?? baseValue);
  const releaseDurationSec = Math.max(4e-3, finiteNumber(args.releaseDurationSec, 0.02));
  const releaseStart = Math.max(
    finiteNumber(args.releaseStartTime, audioCtx.currentTime),
    audioCtx.currentTime + Math.max(1e-3, finiteNumber(args.minLeadSec ?? 1e-3, 1e-3))
  );
  const releaseEnd = releaseStart + releaseDurationSec;
  param.setValueAtTime(startValue, releaseStart);
  param.exponentialRampToValueAtTime(baseValue, releaseEnd);
  return releaseEnd;
}

// src/features/xensonar/audio/scheduledToneLifecycle.ts
function registerScheduledToneLifecycle({
  activeScheduledTonesRef,
  transientRuntime,
  activeTone,
  disconnect
}) {
  activeScheduledTonesRef.current.push(activeTone);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const index = activeScheduledTonesRef.current.indexOf(activeTone);
    if (index >= 0) activeScheduledTonesRef.current.splice(index, 1);
    try {
      transientRuntime.releaseVoice(activeTone.ticket);
    } finally {
      disconnect();
    }
  };
}
function createScheduledToneGraph() {
  const nodes = [];
  let disposed = false;
  return {
    own(node) {
      if (disposed) throw new Error("Cannot add nodes to a released tone graph");
      nodes.push(node);
      return node;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const node of nodes) {
        if ("stop" in node) {
          try {
            node.stop();
          } catch {
          }
        }
        try {
          node.disconnect();
        } catch {
        }
      }
      nodes.length = 0;
    }
  };
}

// src/core/audio/xensonarMicrotonalSoundEngine.ts
var JI_RATIOS = [
  1 / 1,
  16 / 15,
  9 / 8,
  6 / 5,
  5 / 4,
  4 / 3,
  45 / 32,
  3 / 2,
  8 / 5,
  5 / 3,
  9 / 5,
  15 / 8
];
var EDO_STEPS = {
  "12edo": 12,
  "17edo": 17,
  "19edo": 19,
  "24edo": 24,
  "31edo": 31,
  "53edo": 53,
  ji: 12
};
var ENTROPHON_SOUND_CONFIG_STORAGE_KEY = "xensonar.entrophonUnifiedSoundConfig.v116";
var ENTROPHON_TUNING_OPTIONS = [
  { id: "12edo", label: "12-EDO" },
  { id: "17edo", label: "17-EDO" },
  { id: "19edo", label: "19-EDO" },
  { id: "24edo", label: "24-EDO" },
  { id: "31edo", label: "31-EDO" },
  { id: "53edo", label: "53-EDO" },
  { id: "ji", label: "JI" }
];
var ENTROPHON_WAVEFORM_OPTIONS = ["sine", "triangle", "sawtooth", "square"];
var ENTROPHON_FILTER_OPTIONS = ["lowpass", "highpass", "bandpass", "notch"];
var ENTROPHON_DEFAULT_SOUND_CONFIG = {
  wave: {
    enabled: true,
    engineAmount: 1,
    rootFreq: 55,
    tuningId: "31edo",
    tuningStrength: 0,
    waveform: "sawtooth",
    detune: 13.5,
    unison: 4,
    attack: 3e-3,
    decay: 0.055,
    sustain: 0.32,
    release: 0.16,
    pitchBend: 0.42,
    pitchBendTime: 0.09,
    filterType: "lowpass",
    filterFreqBase: 2600,
    filterResonance: 4.8,
    filterEnvAmount: 0.62,
    filterDecay: 0.08,
    delayAmount: 0.18,
    reverbAmount: 0.1,
    distortion: 0.52,
    colorAmount: 0.86,
    foldAmount: 0.48,
    volume: 1
  },
  particle: {
    enabled: true,
    engineAmount: 1,
    rootFreq: 41.2,
    tuningId: "19edo",
    tuningStrength: 0,
    waveform: "square",
    detune: 19,
    unison: 3,
    attack: 12e-4,
    decay: 0.035,
    sustain: 0.14,
    release: 0.075,
    pitchBend: -0.18,
    pitchBendTime: 0.045,
    filterType: "bandpass",
    filterFreqBase: 4200,
    filterResonance: 8.8,
    filterEnvAmount: 0.72,
    filterDecay: 0.045,
    delayAmount: 0.08,
    reverbAmount: 0.04,
    distortion: 0.74,
    colorAmount: 0.92,
    foldAmount: 0.68,
    volume: 1.08
  },
  spectral: {
    enabled: true,
    engineAmount: 1,
    rootFreq: 41.203,
    tuningId: "53edo",
    tuningStrength: 0.98,
    waveform: "sawtooth",
    detune: 3.5,
    unison: 2,
    attack: 0.01,
    decay: 0.16,
    sustain: 0.42,
    release: 0.55,
    pitchBend: 0.08,
    pitchBendTime: 0.24,
    filterType: "bandpass",
    filterFreqBase: 3400,
    filterResonance: 2.4,
    filterEnvAmount: 0.46,
    filterDecay: 0.19,
    delayAmount: 0.12,
    reverbAmount: 0.24,
    distortion: 0.38,
    colorAmount: 0.9,
    foldAmount: 0.58,
    volume: 1
  }
};
var entrophonConfig = cloneConfig(ENTROPHON_DEFAULT_SOUND_CONFIG);
var listeners = /* @__PURE__ */ new Set();
var storageLoaded = false;
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function lerp(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}
function cloneConfig(config) {
  return {
    wave: { ...config.wave },
    particle: { ...config.particle },
    spectral: { ...config.spectral }
  };
}
function normaliseRoot(freq) {
  const root = Number.isFinite(freq ?? NaN) ? Number(freq) : 55;
  return clamp(root, 20, 1200);
}
function resolveStorage() {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}
function loadStoredConfigOnce() {
  if (storageLoaded) return;
  storageLoaded = true;
  const storage = resolveStorage();
  if (!storage) return;
  try {
    const raw = storage.getItem(ENTROPHON_SOUND_CONFIG_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    entrophonConfig = mergeConfig(parsed);
  } catch {
    entrophonConfig = cloneConfig(ENTROPHON_DEFAULT_SOUND_CONFIG);
  }
}
function saveStoredConfig() {
  const storage = resolveStorage();
  if (!storage) return;
  try {
    storage.setItem(ENTROPHON_SOUND_CONFIG_STORAGE_KEY, JSON.stringify(entrophonConfig));
  } catch {
  }
}
function sanitiseSurfaceConfig(surface, patch) {
  const fallback = ENTROPHON_DEFAULT_SOUND_CONFIG[surface];
  const cfg = { ...fallback, ...patch };
  return {
    enabled: cfg.enabled !== false,
    engineAmount: clamp(Number.isFinite(Number(cfg.engineAmount)) ? Number(cfg.engineAmount) : fallback.engineAmount, 0, 1),
    rootFreq: clamp(Number.isFinite(Number(cfg.rootFreq)) ? Number(cfg.rootFreq) : fallback.rootFreq, 20, 1200),
    tuningId: ENTROPHON_TUNING_OPTIONS.some((option) => option.id === cfg.tuningId) ? cfg.tuningId : fallback.tuningId,
    tuningStrength: clamp(Number.isFinite(Number(cfg.tuningStrength)) ? Number(cfg.tuningStrength) : fallback.tuningStrength, 0, 1),
    waveform: ENTROPHON_WAVEFORM_OPTIONS.includes(cfg.waveform) ? cfg.waveform : fallback.waveform,
    detune: clamp(Number.isFinite(Number(cfg.detune)) ? Number(cfg.detune) : fallback.detune, 0, 80),
    unison: Math.round(clamp(Number.isFinite(Number(cfg.unison)) ? Number(cfg.unison) : fallback.unison, 1, 6)),
    attack: clamp(Number.isFinite(Number(cfg.attack)) ? Number(cfg.attack) : fallback.attack, 5e-4, 0.5),
    decay: clamp(Number.isFinite(Number(cfg.decay)) ? Number(cfg.decay) : fallback.decay, 5e-3, 2),
    sustain: clamp(Number.isFinite(Number(cfg.sustain)) ? Number(cfg.sustain) : fallback.sustain, 0, 1),
    release: clamp(Number.isFinite(Number(cfg.release)) ? Number(cfg.release) : fallback.release, 5e-3, 4),
    pitchBend: clamp(Number.isFinite(Number(cfg.pitchBend)) ? Number(cfg.pitchBend) : fallback.pitchBend, -24, 24),
    pitchBendTime: clamp(Number.isFinite(Number(cfg.pitchBendTime)) ? Number(cfg.pitchBendTime) : fallback.pitchBendTime, 2e-3, 4),
    filterType: ENTROPHON_FILTER_OPTIONS.includes(cfg.filterType) ? cfg.filterType : fallback.filterType,
    filterFreqBase: clamp(Number.isFinite(Number(cfg.filterFreqBase)) ? Number(cfg.filterFreqBase) : fallback.filterFreqBase, 40, 18e3),
    filterResonance: clamp(Number.isFinite(Number(cfg.filterResonance)) ? Number(cfg.filterResonance) : fallback.filterResonance, 0.1, 26),
    filterEnvAmount: clamp(Number.isFinite(Number(cfg.filterEnvAmount)) ? Number(cfg.filterEnvAmount) : fallback.filterEnvAmount, 0, 1.5),
    filterDecay: clamp(Number.isFinite(Number(cfg.filterDecay)) ? Number(cfg.filterDecay) : fallback.filterDecay, 5e-3, 3),
    delayAmount: clamp(Number.isFinite(Number(cfg.delayAmount)) ? Number(cfg.delayAmount) : fallback.delayAmount, 0, 1),
    reverbAmount: clamp(Number.isFinite(Number(cfg.reverbAmount)) ? Number(cfg.reverbAmount) : fallback.reverbAmount, 0, 1),
    distortion: clamp(Number.isFinite(Number(cfg.distortion)) ? Number(cfg.distortion) : fallback.distortion, 0, 1),
    colorAmount: clamp(Number.isFinite(Number(cfg.colorAmount)) ? Number(cfg.colorAmount) : fallback.colorAmount, 0, 1.5),
    foldAmount: clamp(Number.isFinite(Number(cfg.foldAmount)) ? Number(cfg.foldAmount) : fallback.foldAmount, 0, 1.5),
    volume: clamp(Number.isFinite(Number(cfg.volume)) ? Number(cfg.volume) : fallback.volume, 0, 2)
  };
}
function mergeConfig(partial) {
  return {
    wave: sanitiseSurfaceConfig("wave", partial.wave ?? {}),
    particle: sanitiseSurfaceConfig("particle", partial.particle ?? {}),
    spectral: sanitiseSurfaceConfig("spectral", partial.spectral ?? {})
  };
}
function notifyConfigChanged() {
  for (const listener of listeners) listener();
}
function getEntrophonSoundConfig() {
  loadStoredConfigOnce();
  return cloneConfig(entrophonConfig);
}
function readEntrophonSurfaceSoundConfig(surface) {
  loadStoredConfigOnce();
  return entrophonConfig[surface];
}
function getEntrophonSurfaceSoundConfig(surface) {
  return { ...readEntrophonSurfaceSoundConfig(surface) };
}
function resetEntrophonSoundConfig() {
  entrophonConfig = cloneConfig(ENTROPHON_DEFAULT_SOUND_CONFIG);
  storageLoaded = true;
  saveStoredConfig();
  notifyConfigChanged();
  return getEntrophonSoundConfig();
}
function isEntrophonWaveVoiceActive() {
  const cfg = readEntrophonSurfaceSoundConfig("wave");
  return cfg.enabled && cfg.engineAmount > 1e-4;
}
function resolveSurfaceTuningStrength(surface, requested) {
  const cfg = getEntrophonSurfaceSoundConfig(surface);
  const base = Number.isFinite(requested ?? NaN) ? Number(requested) : cfg.tuningStrength;
  return clamp(base * cfg.engineAmount, 0, 1);
}
function resolveXensonarTunedFrequency(args) {
  const surface = args.surface ?? "wave";
  const cfg = getEntrophonSurfaceSoundConfig(surface);
  const rawFreq = clamp(Number.isFinite(args.freq) ? args.freq : 220, 10, 24e3);
  const rootFreq = normaliseRoot(args.rootFreq ?? cfg.rootFreq);
  const tuningId = args.tuningId ?? cfg.tuningId;
  const strength = resolveSurfaceTuningStrength(surface, args.strength ?? cfg.tuningStrength);
  if (!cfg.enabled || strength <= 1e-4) return rawFreq;
  let targetFreq = rawFreq;
  const octaves = Math.log2(rawFreq / rootFreq);
  if (tuningId === "ji") {
    const octave = Math.floor(octaves);
    const frac = octaves - octave;
    const pc = Math.round(frac * 12) % 12;
    const ratio = JI_RATIOS[(pc + 12) % 12];
    targetFreq = rootFreq * Math.pow(2, octave) * ratio;
  } else {
    const steps = EDO_STEPS[tuningId] ?? 31;
    const step = Math.round(octaves * steps);
    targetFreq = rootFreq * Math.pow(2, step / steps);
  }
  const centsRaw = Math.log2(rawFreq / rootFreq) * 1200;
  const centsTarget = Math.log2(targetFreq / rootFreq) * 1200;
  const cents = lerp(centsRaw, centsTarget, strength);
  return clamp(rootFreq * Math.pow(2, cents / 1200), 10, 24e3);
}
function resolveXensonarMicrotonalVoice(args) {
  const surface = args.surface;
  const cfg = getEntrophonSurfaceSoundConfig(surface);
  const surfaceOwnsTuning = surface === "spectral" || args.rootFreq !== void 0 || args.tuningId !== void 0 || args.tuningStrength !== void 0;
  const tunedFreq = resolveXensonarTunedFrequency({
    freq: args.freq,
    rootFreq: surfaceOwnsTuning ? args.rootFreq ?? cfg.rootFreq : args.freq,
    tuningId: surfaceOwnsTuning ? args.tuningId ?? cfg.tuningId : cfg.tuningId,
    surface,
    strength: surfaceOwnsTuning ? args.tuningStrength ?? cfg.tuningStrength : 0
  });
  const unison = Math.max(1, Math.min(6, Math.round(args.unison ?? cfg.unison)));
  const baseDetune = Number.isFinite(args.detuneCents ?? NaN) ? Number(args.detuneCents) : cfg.detune;
  const oscillatorFreqs = [];
  for (let i = 0; i < unison; i++) {
    const offset = unison === 1 ? 0 : (i - (unison - 1) / 2) * baseDetune;
    oscillatorFreqs.push(clamp(tunedFreq * Math.pow(2, offset / 1200), 10, 24e3));
  }
  const colorAmount = cfg.enabled ? cfg.colorAmount * cfg.engineAmount : 0;
  const surfaceSteps = surface === "particle" ? 19 : surface === "spectral" ? 53 : 31;
  const colorFreqs = surface === "wave" ? [tunedFreq * 0.5, tunedFreq * Math.pow(2, 19 / surfaceSteps), tunedFreq * Math.pow(2, 7 / surfaceSteps)] : surface === "particle" ? [tunedFreq * Math.pow(2, 6 / surfaceSteps), tunedFreq * Math.pow(2, 11 / surfaceSteps), tunedFreq * 0.5] : [tunedFreq * 2, tunedFreq * Math.pow(2, 31 / surfaceSteps), tunedFreq * Math.pow(2, 7 / surfaceSteps)];
  const baseColorGains = surface === "wave" ? [0.24, 0.2, 0.14] : surface === "particle" ? [0.36, 0.22, 0.12] : [0.26, 0.18, 0.12];
  const colorGains = baseColorGains.map((gain) => gain * colorAmount);
  const requestedCutoff = Number.isFinite(args.filterFreq ?? NaN) ? Number(args.filterFreq) : void 0;
  const filterFreq = clamp(
    requestedCutoff ? lerp(requestedCutoff, cfg.filterFreqBase, 0.72) : cfg.filterFreqBase,
    40,
    19e3
  );
  const filterQ = clamp(
    args.filterQ ? lerp(args.filterQ, cfg.filterResonance, 0.72) : cfg.filterResonance,
    0.1,
    26
  );
  const gainScale = (surface === "particle" ? 1.1 : surface === "spectral" ? 0.94 : 1.16) * cfg.volume * (cfg.enabled ? 1 : 0.82);
  const drive = 0.55 + cfg.distortion * 5.6 + cfg.foldAmount * 2.3;
  return {
    tunedFreq,
    oscillatorFreqs,
    waveform: cfg.waveform,
    gainScale,
    volumeScale: cfg.volume,
    filterType: cfg.filterType,
    filterFreq,
    filterQ,
    filterEnvAmount: cfg.filterEnvAmount,
    filterDecay: cfg.filterDecay,
    drive,
    colorFreqs: colorFreqs.map((freq) => clamp(freq, 10, 24e3)),
    colorGains,
    attack: cfg.attack,
    decay: cfg.decay,
    sustain: cfg.sustain,
    release: cfg.release,
    pitchBend: cfg.pitchBend,
    pitchBendTime: cfg.pitchBendTime,
    delayAmount: cfg.delayAmount,
    reverbAmount: cfg.reverbAmount,
    distortion: cfg.distortion,
    colorAmount: cfg.colorAmount,
    foldAmount: cfg.foldAmount,
    engineAmount: cfg.engineAmount,
    config: cfg
  };
}
var engineDriveCurveCache = /* @__PURE__ */ new Map();
function makeXensonarEngineDriveCurve(amount = 1) {
  const normalized = Number.isFinite(amount) ? clamp(amount, 0, 8) : 1;
  const cached = engineDriveCurveCache.get(normalized);
  if (cached) return cached.slice();
  const n = 2048;
  const curve = new Float32Array(n);
  const k = normalized * 18 + 1;
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1) * 2 - 1;
    curve[i] = Math.tanh(x * k) * (1 - 0.06 * Math.abs(x));
  }
  if (engineDriveCurveCache.size >= 32) {
    engineDriveCurveCache.delete(engineDriveCurveCache.keys().next().value);
  }
  engineDriveCurveCache.set(normalized, curve);
  return curve.slice();
}

// src/features/xensonar/browserImplant/useBrowserEntrophonImplant.ts
var import_react2 = __toESM(require_react(), 1);

// src/features/xensonar/audio/audioGraphConnectionRegistry.ts
var createdAtIso = (/* @__PURE__ */ new Date()).toISOString();

// src/features/xensonar/browserImplant/protocol/tonePlanRecord.ts
var TONE_PLAN_WORDS = 64;
var TONE_PLAN_BYTES = TONE_PLAN_WORDS * 4;

// src/features/xensonar/browserImplant/runtimeDiagnostics.ts
var MAX_EVENTS = 1200;
function resolveRuntimeArtifactVersion() {
  if (typeof window === "undefined") return null;
  const fileName = window.location?.pathname?.split("/").pop() ?? "";
  const match = fileName.match(/Xensonar_(\d+(?:[._]\d+)?)_/i);
  return match?.[1] ?? null;
}
function resolveDiagnosticBuild() {
  const version = resolveRuntimeArtifactVersion();
  return version ? `${version}-browser-c11-runtime-diagnostic` : "browser-c11-runtime-diagnostic";
}
var BUILD = resolveDiagnosticBuild();
var seq = 0;
function nowPerf() {
  return typeof performance !== "undefined" && typeof performance.now === "function" ? Math.round(performance.now() * 1e3) / 1e3 : 0;
}
function makeSessionId() {
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  return `${stamp}-${Math.random().toString(36).slice(2, 8)}`;
}
var store = {
  version: 1,
  build: BUILD,
  sessionId: makeSessionId(),
  startedIso: (/* @__PURE__ */ new Date()).toISOString(),
  events: []
};
function serializable(value, depth = 0) {
  if (depth > 5) return "[depth-limit]";
  if (value == null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack ?? null };
  if (value instanceof ArrayBuffer) return { arrayBufferBytes: value.byteLength };
  if (ArrayBuffer.isView(value)) return { typedArray: value.constructor?.name ?? "view", byteLength: value.byteLength };
  if (Array.isArray(value)) return value.slice(0, 64).map((item) => serializable(item, depth + 1));
  if (typeof value === "object") {
    const out = {};
    for (const [key, child] of Object.entries(value).slice(0, 64)) {
      try {
        out[key] = serializable(child, depth + 1);
      } catch {
        out[key] = "[unserializable]";
      }
    }
    return out;
  }
  return String(value);
}
function publishGlobal() {
  if (typeof window === "undefined") return;
  window.__XENSONAR_BROWSER_IMPLANT_DIAGNOSTICS__ = store;
}
function recordBrowserImplantDiagnostic(area, event, detail) {
  const entry = {
    seq: ++seq,
    iso: (/* @__PURE__ */ new Date()).toISOString(),
    perfMs: nowPerf(),
    area,
    event,
    ...detail === void 0 ? {} : { detail: serializable(detail) }
  };
  store.events.push(entry);
  if (store.events.length > MAX_EVENTS) store.events.splice(0, store.events.length - MAX_EVENTS);
  publishGlobal();
}
publishGlobal();

// src/features/xensonar/browserImplant/protocol/renderAdmission.ts
var ENTROPHON_MAX_UNITS_PER_BODY = 28;
var LIVE_TRANSPORT_LEAD_FRAMES = 256;

// src/features/xensonar/browserImplant/useBrowserWaveStarterImplant.ts
var import_react = __toESM(require_react(), 1);

// src/features/xensonar/audio/waveStarterSynthPresetManifest.json
var waveStarterSynthPresetManifest_default = {
  version: "wave-starter-synth-preset-v1",
  presets: {
    glass_ping: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.4,
        waveform: "triangle",
        gainMul: 1,
        resonance: 2,
        cutoffHz: 1800,
        prominence: 1
      }
    ],
    soft_pluck: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.3,
        waveform: "sine",
        gainMul: 1,
        resonance: 1,
        cutoffHz: 1200,
        prominence: 1
      }
    ],
    bell_tone: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.5,
        waveform: "sine",
        gainMul: 0.8,
        resonance: 1,
        cutoffHz: 2400,
        prominence: 1
      },
      {
        freqMul: 2,
        delay: 0.02,
        duration: 0.3,
        waveform: "triangle",
        gainMul: 0.4,
        resonance: 1,
        cutoffHz: 2400,
        prominence: 0.56
      }
    ],
    clean_pluck: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.25,
        waveform: "sawtooth",
        gainMul: 0.7,
        resonance: 3,
        cutoffHz: 800,
        prominence: 1
      }
    ],
    deep_sub: [
      {
        freqMul: 0.5,
        delay: 0,
        duration: 0.55,
        waveform: "sine",
        gainMul: 0.9,
        resonance: 1.4,
        cutoffHz: 620,
        prominence: 1
      },
      {
        freqMul: 0.75,
        delay: 0.03,
        duration: 0.45,
        waveform: "triangle",
        gainMul: 0.35,
        resonance: 1.2,
        cutoffHz: 900,
        prominence: 0.6
      }
    ],
    vibrato_glass: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.52,
        waveform: "triangle",
        gainMul: 0.78,
        resonance: 1.8,
        cutoffHz: 2100,
        prominence: 1
      },
      {
        freqMul: 2.01,
        delay: 0.018,
        duration: 0.46,
        waveform: "sine",
        gainMul: 0.34,
        resonance: 1.1,
        cutoffHz: 2600,
        prominence: 0.52
      },
      {
        freqMul: 0.998,
        delay: 0.028,
        duration: 0.62,
        waveform: "sine",
        gainMul: 0.22,
        resonance: 1,
        cutoffHz: 1700,
        prominence: 0.34
      }
    ],
    tape_halo: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.7,
        waveform: "triangle",
        gainMul: 0.72,
        resonance: 1.6,
        cutoffHz: 1400,
        prominence: 1
      },
      {
        freqMul: 1.5,
        delay: 0.03,
        duration: 0.56,
        waveform: "sine",
        gainMul: 0.32,
        resonance: 1,
        cutoffHz: 1800,
        prominence: 0.54
      },
      {
        freqMul: 0.5,
        delay: 0.05,
        duration: 0.64,
        waveform: "sine",
        gainMul: 0.24,
        resonance: 0.9,
        cutoffHz: 900,
        prominence: 0.3
      }
    ],
    membrane_thump: [
      {
        freqMul: 0.5,
        delay: 0,
        duration: 0.24,
        waveform: "triangle",
        gainMul: 0.95,
        resonance: 1.2,
        cutoffHz: 520,
        prominence: 1
      },
      {
        freqMul: 0.98,
        delay: 0.01,
        duration: 0.16,
        waveform: "sine",
        gainMul: 0.24,
        resonance: 1,
        cutoffHz: 760,
        prominence: 0.42
      }
    ],
    reed_sigh: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.28,
        waveform: "square",
        gainMul: 0.7,
        resonance: 2.4,
        cutoffHz: 1200,
        prominence: 1
      },
      {
        freqMul: 1.5,
        delay: 0.018,
        duration: 0.32,
        waveform: "triangle",
        gainMul: 0.24,
        resonance: 2.8,
        cutoffHz: 1700,
        prominence: 0.46
      }
    ],
    spark_chime: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.18,
        waveform: "sine",
        gainMul: 0.72,
        resonance: 3.6,
        cutoffHz: 3e3,
        prominence: 1
      },
      {
        freqMul: 2.48,
        delay: 0.01,
        duration: 0.12,
        waveform: "triangle",
        gainMul: 0.22,
        resonance: 2.2,
        cutoffHz: 4200,
        prominence: 0.34
      },
      {
        freqMul: 3.72,
        delay: 0.016,
        duration: 0.1,
        waveform: "sine",
        gainMul: 0.12,
        resonance: 1.6,
        cutoffHz: 5200,
        prominence: 0.18
      }
    ],
    bowed_glass: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.82,
        waveform: "triangle",
        gainMul: 0.66,
        resonance: 1.8,
        cutoffHz: 2e3,
        prominence: 1
      },
      {
        freqMul: 2.01,
        delay: 0.06,
        duration: 0.74,
        waveform: "sine",
        gainMul: 0.24,
        resonance: 1.1,
        cutoffHz: 2800,
        prominence: 0.42
      },
      {
        freqMul: 0.5,
        delay: 0.03,
        duration: 0.64,
        waveform: "sine",
        gainMul: 0.14,
        resonance: 0.9,
        cutoffHz: 1200,
        prominence: 0.24
      }
    ],
    kalimba_tine: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.24,
        waveform: "triangle",
        gainMul: 0.76,
        resonance: 2.2,
        cutoffHz: 2200,
        prominence: 1
      },
      {
        freqMul: 2.04,
        delay: 0.012,
        duration: 0.16,
        waveform: "sine",
        gainMul: 0.2,
        resonance: 1.2,
        cutoffHz: 3200,
        prominence: 0.34
      }
    ],
    gong_wash: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.64,
        waveform: "sine",
        gainMul: 0.72,
        resonance: 1.6,
        cutoffHz: 1600,
        prominence: 1
      },
      {
        freqMul: 1.5,
        delay: 0.02,
        duration: 0.52,
        waveform: "triangle",
        gainMul: 0.24,
        resonance: 1.1,
        cutoffHz: 2200,
        prominence: 0.46
      },
      {
        freqMul: 2.48,
        delay: 0.06,
        duration: 0.4,
        waveform: "sine",
        gainMul: 0.14,
        resonance: 1,
        cutoffHz: 2600,
        prominence: 0.24
      }
    ],
    chime_spray: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.2,
        waveform: "sine",
        gainMul: 0.68,
        resonance: 3.8,
        cutoffHz: 3400,
        prominence: 1
      },
      {
        freqMul: 2.62,
        delay: 0.01,
        duration: 0.12,
        waveform: "triangle",
        gainMul: 0.2,
        resonance: 2.2,
        cutoffHz: 4600,
        prominence: 0.34
      },
      {
        freqMul: 3.94,
        delay: 0.016,
        duration: 0.1,
        waveform: "sine",
        gainMul: 0.12,
        resonance: 1.8,
        cutoffHz: 5400,
        prominence: 0.18
      }
    ],
    dust_pulse: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.14,
        waveform: "triangle",
        gainMul: 0.56,
        resonance: 3.4,
        cutoffHz: 2600,
        prominence: 1
      },
      {
        freqMul: 2.2,
        delay: 4e-3,
        duration: 0.09,
        waveform: "sine",
        gainMul: 0.14,
        resonance: 2.2,
        cutoffHz: 4200,
        prominence: 0.24
      },
      {
        freqMul: 3.36,
        delay: 0.012,
        duration: 0.08,
        waveform: "sine",
        gainMul: 0.08,
        resonance: 1.6,
        cutoffHz: 5200,
        prominence: 0.12
      }
    ]
  }
};

// src/features/xensonar/audio/waveStarterPresetTonePlan.ts
var SYNTH_PRESET_MANIFEST = waveStarterSynthPresetManifest_default;
var WAVE_STARTER_SYNTH_PRESET_MANIFEST_VERSION = SYNTH_PRESET_MANIFEST.version;
var renderDemand = Object.fromEntries(Object.entries(SYNTH_PRESET_MANIFEST.presets).map(([key, tones]) => [key, { voices: tones.length, units: tones.length * 2 }]));

// src/features/xensonar/resonanceKeyboard.ts
var normalizeKeyboardPitchKey = (key) => key.toLowerCase();
var createKeyboardPitchMap = (keyList) => new Map(keyList.map((key, index) => [normalizeKeyboardPitchKey(key), index]));
var createKeyboardPitchCodeMap = (codeList) => new Map(codeList.map((code, index) => [code, index]));

// src/features/xensonar/domain/instrumentData.ts
var KAMMERTON_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "q", "w", "e", "r", "t", "z", "u", "i", "o", "p"];
var KAMMERTON_KEY_CODES = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyZ", "KeyU", "KeyI", "KeyO", "KeyP"];
var MICRO_RATIOS = [1, 16 / 15, 10 / 9, 9 / 8, 7 / 6, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8];
var BP_13TET_RATIOS = Array.from({ length: 13 }, (_, step) => Math.pow(3, step / 13));
var GAMELAN_PELOG_CENTS = [0, 120, 270, 560, 690, 840, 1080];
var MAQAM_RAST_CENTS = [0, 200, 350, 500, 700, 900, 1050];
var GRID_RASTER_REGISTRY = [
  { id: "12edo", label: "12 EDO", family: "edo", periodFamily: "octave", divisionKind: "equal", steps: 12, defaultModePolicy: "church_projection", hotkeyCycleEligible: true, description: "Equal divisions of the octave.", periodCents: 1200, builtIn: true },
  { id: "17edo", label: "17 EDO", family: "edo", periodFamily: "octave", divisionKind: "equal", steps: 17, defaultModePolicy: "church_projection", hotkeyCycleEligible: true, description: "Equal divisions of the octave.", periodCents: 1200, builtIn: true },
  { id: "19edo", label: "19 EDO", family: "edo", periodFamily: "octave", divisionKind: "equal", steps: 19, defaultModePolicy: "church_projection", hotkeyCycleEligible: true, description: "Equal divisions of the octave.", periodCents: 1200, builtIn: true },
  { id: "22edo", label: "22 EDO", family: "edo", periodFamily: "octave", divisionKind: "equal", steps: 22, defaultModePolicy: "church_projection", hotkeyCycleEligible: true, description: "Equal divisions of the octave.", periodCents: 1200, builtIn: true },
  { id: "31edo", label: "31 EDO", family: "edo", periodFamily: "octave", divisionKind: "equal", steps: 31, defaultModePolicy: "church_projection", hotkeyCycleEligible: true, description: "Equal divisions of the octave.", periodCents: 1200, builtIn: true },
  { id: "bp", label: "Bohlen-Pierce (13-EDT)", family: "edt", periodFamily: "tritave", divisionKind: "equal", steps: 13, defaultModePolicy: "bp_native", hotkeyCycleEligible: true, description: "Equal divisions of the tritave with native Bohlen-Pierce modes.", periodCents: 1200 * Math.log2(3), builtIn: true },
  { id: "ji", label: "Just Intonation", family: "ji", periodFamily: "octave", divisionKind: "ratio", steps: 12, defaultModePolicy: "church_projection", hotkeyCycleEligible: true, description: "Ratio-based octave field using the existing JI pitch pool.", periodCents: 1200, builtIn: true },
  { id: "gamelan", label: "Gamelan (Pelog-ish)", family: "cdo", periodFamily: "octave", divisionKind: "custom", steps: 7, defaultModePolicy: "church_projection", hotkeyCycleEligible: true, description: "Custom divisions of the octave using the current Pelog-like cents list.", periodCents: 1200, stepCents: [...GAMELAN_PELOG_CENTS], builtIn: true },
  { id: "maqam", label: "Maqam (Rast-ish)", family: "cdo", periodFamily: "octave", divisionKind: "custom", steps: 7, defaultModePolicy: "church_projection", hotkeyCycleEligible: true, description: "Custom divisions of the octave using the current Rast-like cents list.", periodCents: 1200, stepCents: [...MAQAM_RAST_CENTS], builtIn: true }
];
var GRID_TUNING_OPTIONS = GRID_RASTER_REGISTRY.filter((entry) => entry.hotkeyCycleEligible).map((entry) => ({ value: entry.id, label: entry.label }));
var DEFAULT_ACTIVE_GRID_TUNING_RACK = GRID_TUNING_OPTIONS.map((option) => option.value).slice(0, 9);
var DRONE_PRESETS = [
  { value: "warm_pad", label: "Warm Pad" },
  { value: "string_swell", label: "String Swell" },
  { value: "dark_sub", label: "Dark Sub" },
  { value: "metallic", label: "Metallic" },
  { value: "vocal_choir", label: "Vocal Choir" },
  { value: "ethereal_halo", label: "Ethereal Halo" },
  { value: "reed_drone", label: "Reed Drone" },
  { value: "pulse_matrix", label: "Pulse Matrix" },
  { value: "fjord_tape", label: "Fjord Tape" },
  { value: "resonant_fifths", label: "Resonant Fifths" },
  { value: "cello", label: "Cello" },
  { value: "saxophon", label: "Saxophon" },
  { value: "glass_pipe", label: "Glass Pipe" },
  { value: "membrane_bloom", label: "Membrane Bloom" },
  { value: "bronze_reed", label: "Bronze Reed" },
  { value: "dust_bow", label: "Dust Bow" }
];
var PRESET_MAP = {
  warm_pad: { oscA: "sine", oscB: "triangle", filterType: "lowpass", cutoffBase: 620, cutoffSpan: 2200, qBase: 0.6, qSpan: 1.8, gainA: 0.03, gainASpan: 5e-3, gainBBase: 1e-3, gainBProfile: 0.012, lfoBase: 5, lfoSpan: 18, overtoneRatio: 2, overtoneDriftCents: 6 },
  string_swell: { oscA: "triangle", oscB: "sawtooth", filterType: "lowpass", cutoffBase: 780, cutoffSpan: 3e3, qBase: 0.9, qSpan: 2.4, gainA: 0.026, gainASpan: 0.01, gainBBase: 1e-3, gainBProfile: 0.017, lfoBase: 8, lfoSpan: 28, overtoneRatio: 3 / 2, overtoneDriftCents: 9 },
  dark_sub: { oscA: "sine", oscB: "sine", filterType: "lowpass", cutoffBase: 430, cutoffSpan: 1300, qBase: 0.5, qSpan: 1.1, gainA: 0.034, gainASpan: 3e-3, gainBBase: 8e-4, gainBProfile: 8e-3, lfoBase: 3, lfoSpan: 10, overtoneRatio: 4 / 3, overtoneDriftCents: 4 },
  metallic: { oscA: "sawtooth", oscB: "triangle", filterType: "bandpass", cutoffBase: 980, cutoffSpan: 4200, qBase: 1.2, qSpan: 5.2, gainA: 0.018, gainASpan: 0.012, gainBBase: 1e-3, gainBProfile: 0.02, lfoBase: 12, lfoSpan: 38, overtoneRatio: 11 / 8, overtoneDriftCents: 16 },
  vocal_choir: { oscA: "triangle", oscB: "triangle", filterType: "bandpass", cutoffBase: 900, cutoffSpan: 2600, qBase: 1.4, qSpan: 3.4, gainA: 0.022, gainASpan: 9e-3, gainBBase: 1e-3, gainBProfile: 0.015, lfoBase: 15, lfoSpan: 40, overtoneRatio: 5 / 4, overtoneDriftCents: 11 },
  ethereal_halo: { oscA: "sine", oscB: "sine", filterType: "lowpass", cutoffBase: 1200, cutoffSpan: 3e3, qBase: 0.6, qSpan: 2.2, gainA: 0.019, gainASpan: 7e-3, gainBBase: 15e-4, gainBProfile: 0.016, lfoBase: 14, lfoSpan: 36, overtoneRatio: 9 / 4, overtoneDriftCents: 13 },
  reed_drone: { oscA: "square", oscB: "sawtooth", filterType: "lowpass", cutoffBase: 700, cutoffSpan: 2400, qBase: 1.1, qSpan: 2.8, gainA: 0.023, gainASpan: 9e-3, gainBBase: 1e-3, gainBProfile: 0.014, lfoBase: 7, lfoSpan: 20, overtoneRatio: 7 / 4, overtoneDriftCents: 10 },
  pulse_matrix: { oscA: "square", oscB: "triangle", filterType: "lowpass", cutoffBase: 840, cutoffSpan: 3600, qBase: 0.9, qSpan: 4.8, gainA: 0.02, gainASpan: 0.011, gainBBase: 1e-3, gainBProfile: 0.018, lfoBase: 16, lfoSpan: 48, overtoneRatio: 13 / 8, overtoneDriftCents: 15 },
  fjord_tape: { oscA: "triangle", oscB: "sine", filterType: "lowpass", cutoffBase: 560, cutoffSpan: 1800, qBase: 0.7, qSpan: 2.1, gainA: 0.028, gainASpan: 6e-3, gainBBase: 1e-3, gainBProfile: 0.011, lfoBase: 9, lfoSpan: 16, overtoneRatio: 6 / 5, overtoneDriftCents: 7 },
  resonant_fifths: { oscA: "triangle", oscB: "square", filterType: "lowpass", cutoffBase: 760, cutoffSpan: 3300, qBase: 1, qSpan: 4.1, gainA: 0.023, gainASpan: 9e-3, gainBBase: 1e-3, gainBProfile: 0.016, lfoBase: 11, lfoSpan: 34, overtoneRatio: 3 / 2, overtoneDriftCents: 12 },
  cello: { oscA: "sawtooth", oscB: "triangle", filterType: "lowpass", cutoffBase: 320, cutoffSpan: 1800, qBase: 0.8, qSpan: 2.1, gainA: 0.035, gainASpan: 5e-3, gainBBase: 1e-3, gainBProfile: 0.02, lfoBase: 5, lfoSpan: 12, overtoneRatio: 3 / 2, overtoneDriftCents: 5 },
  saxophon: { oscA: "sawtooth", oscB: "square", filterType: "bandpass", cutoffBase: 480, cutoffSpan: 2200, qBase: 1.8, qSpan: 4.5, gainA: 0.025, gainASpan: 0.01, gainBBase: 1e-3, gainBProfile: 0.015, lfoBase: 6, lfoSpan: 14, overtoneRatio: 5 / 3, overtoneDriftCents: 8 },
  glass_pipe: { oscA: "sine", oscB: "triangle", filterType: "bandpass", cutoffBase: 1100, cutoffSpan: 3900, qBase: 1.8, qSpan: 5.4, gainA: 0.018, gainASpan: 8e-3, gainBBase: 14e-4, gainBProfile: 0.017, lfoBase: 12, lfoSpan: 30, overtoneRatio: 9 / 4, overtoneDriftCents: 14 },
  membrane_bloom: { oscA: "triangle", oscB: "sine", filterType: "lowpass", cutoffBase: 260, cutoffSpan: 1500, qBase: 0.8, qSpan: 2.6, gainA: 0.038, gainASpan: 7e-3, gainBBase: 12e-4, gainBProfile: 0.018, lfoBase: 4, lfoSpan: 10, overtoneRatio: 4 / 3, overtoneDriftCents: 4 },
  bronze_reed: { oscA: "square", oscB: "triangle", filterType: "bandpass", cutoffBase: 640, cutoffSpan: 2600, qBase: 1.4, qSpan: 4.2, gainA: 0.024, gainASpan: 9e-3, gainBBase: 12e-4, gainBProfile: 0.017, lfoBase: 8, lfoSpan: 18, overtoneRatio: 11 / 8, overtoneDriftCents: 10 },
  dust_bow: { oscA: "triangle", oscB: "sawtooth", filterType: "lowpass", cutoffBase: 520, cutoffSpan: 2200, qBase: 0.9, qSpan: 3.2, gainA: 0.027, gainASpan: 8e-3, gainBBase: 11e-4, gainBProfile: 0.014, lfoBase: 7, lfoSpan: 24, overtoneRatio: 7 / 4, overtoneDriftCents: 11 }
};
var CHURCH_MODES = [
  { value: "chromatic", label: "Chromatisch", steps: Array.from({ length: 12 }, (_, i) => i) },
  { value: "ionian", label: "Ionisch (Dur)", steps: [0, 2, 4, 5, 7, 9, 11] },
  { value: "dorian", label: "Dorisch", steps: [0, 2, 3, 5, 7, 9, 10] },
  { value: "ukr_dorian", label: "ukr-dorisch", steps: [0, 2, 3, 6, 7, 9, 10] },
  { value: "phrygian", label: "Phrygisch", steps: [0, 1, 3, 5, 7, 8, 10] },
  { value: "lydian", label: "Lydisch", steps: [0, 2, 4, 6, 7, 9, 11] },
  { value: "mixolydian", label: "Mixolydisch", steps: [0, 2, 4, 5, 7, 9, 10] },
  { value: "aeolian", label: "Aeolisch (Moll)", steps: [0, 2, 3, 5, 7, 8, 10] },
  { value: "locrian", label: "Lokrisch", steps: [0, 1, 3, 5, 6, 8, 10] },
  { value: "bp_lambda", label: "BP Lambda", steps: [0, 2, 3, 4, 6, 7, 9, 10, 12] },
  { value: "bp_major", label: "BP Dur", steps: [0, 2, 4, 5, 7, 8, 9, 11, 12] },
  { value: "bp_minor", label: "BP Moll", steps: [0, 1, 3, 5, 6, 8, 9, 11, 12] }
];
var BASE_CHURCH_MODES = CHURCH_MODES.filter((mode) => !mode.value.startsWith("bp_"));
var BP_CHURCH_MODES = CHURCH_MODES.filter((mode) => mode.value === "chromatic" || mode.value.startsWith("bp_"));
var JI_NODES = [
  { ratio: 1 / 1, cents: 0, label: "Root" },
  { ratio: 9 / 8, cents: 203.9, label: "9/8" },
  { ratio: 6 / 5, cents: 315.6, label: "6/5" },
  { ratio: 5 / 4, cents: 386.3, label: "5/4" },
  { ratio: 4 / 3, cents: 498, label: "4/3" },
  { ratio: 11 / 8, cents: 551.3, label: "11/8" },
  { ratio: 3 / 2, cents: 701.9, label: "3/2" },
  { ratio: 8 / 5, cents: 813.7, label: "8/5" },
  { ratio: 13 / 8, cents: 840.5, label: "13/8" },
  { ratio: 5 / 3, cents: 884.3, label: "5/3" },
  { ratio: 7 / 4, cents: 968.8, label: "7/4" },
  { ratio: 15 / 8, cents: 1088.3, label: "15/8" }
];
var DRONE_JI_OVERTONES = JI_NODES.filter((n) => n.label !== "Root");
var KAMMERTON_KEY_MAP = createKeyboardPitchMap(KAMMERTON_KEYS);
var KAMMERTON_KEY_CODE_MAP = createKeyboardPitchCodeMap(KAMMERTON_KEY_CODES);
var DRONE_OVERTONE_PRESET_DEFAULTS = {
  warm_pad: { "5/4": 0.55, "3/2": 0.72, "4/3": 0.48, "6/5": 0.24, "15/8": 0.2 },
  string_swell: { "3/2": 0.68, "5/3": 0.46, "5/4": 0.42, "8/5": 0.3, "15/8": 0.28 },
  dark_sub: { "4/3": 0.52, "3/2": 0.35, "6/5": 0.22 },
  metallic: { "11/8": 0.62, "13/8": 0.58, "7/4": 0.4, "3/2": 0.24 },
  vocal_choir: { "5/4": 0.62, "3/2": 0.56, "15/8": 0.4, "9/8": 0.3 },
  ethereal_halo: { "15/8": 0.66, "13/8": 0.54, "11/8": 0.42, "3/2": 0.36 },
  reed_drone: { "6/5": 0.48, "4/3": 0.52, "3/2": 0.58, "7/4": 0.34 },
  pulse_matrix: { "9/8": 0.52, "5/4": 0.44, "11/8": 0.46, "13/8": 0.5 },
  fjord_tape: { "4/3": 0.44, "3/2": 0.52, "5/3": 0.36, "6/5": 0.3 },
  resonant_fifths: { "3/2": 0.78, "4/3": 0.66, "5/3": 0.44, "15/8": 0.32 },
  cello: { "6/5": 0.4, "5/4": 0.48, "3/2": 0.58, "8/5": 0.35 },
  saxophon: { "5/4": 0.52, "11/8": 0.38, "3/2": 0.5, "7/4": 0.34 },
  glass_pipe: { "11/8": 0.56, "13/8": 0.52, "15/8": 0.44, "3/2": 0.32 },
  membrane_bloom: { "4/3": 0.66, "3/2": 0.42, "6/5": 0.28, "5/4": 0.22 },
  bronze_reed: { "5/4": 0.46, "11/8": 0.44, "3/2": 0.52, "7/4": 0.38 },
  dust_bow: { "6/5": 0.42, "4/3": 0.46, "3/2": 0.4, "15/8": 0.28 }
};
var createEmptyOvertoneMix = () => Object.fromEntries(DRONE_JI_OVERTONES.map((node) => [node.label, 0]));
var createOvertoneMixByPreset = () => {
  const byPreset = {};
  for (const preset of DRONE_PRESETS) {
    const mix = createEmptyOvertoneMix();
    const defaults = DRONE_OVERTONE_PRESET_DEFAULTS[preset.value] ?? {};
    for (const [label, value] of Object.entries(defaults)) {
      if (typeof value === "number") {
        mix[label] = value;
      }
    }
    byPreset[preset.value] = mix;
  }
  return byPreset;
};
var DEFAULT_OVERTONE_BY_PRESET = createOvertoneMixByPreset();

// src/features/xensonar/rooms/resonanceRuntimeMath.ts
var MAX_RECORDING_MS = 15 * 60 * 1e3;

// src/features/xensonar/browserImplant/useBrowserEntrophonImplant.ts
var runtimes = /* @__PURE__ */ new WeakMap();
var ROUTE_SNAPSHOT_FLUSH_MS = 900;
function publishRouteSnapshot(ctx, state) {
  if (typeof window === "undefined") return;
  window.__XENSONAR_ENTROPHON_ROUTE__ = {
    architecture: state.owned ? "browser-c11-wasm" : "legacy-webaudio",
    ready: state.ready,
    owned: state.owned,
    failedAfterOwnership: state.failedAfterOwnership,
    submitted: state.submitted,
    failed: state.failed,
    legacyFallbacks: state.legacyFallbacks,
    lastLegacyFallbackReason: state.lastLegacyFallbackReason,
    sampleRate: ctx.sampleRate,
    host: state.host?.diagnosticSnapshot() ?? null
  };
}
function clearScheduledRouteSnapshot(state) {
  if (state.routeSnapshotTimer === null || typeof window === "undefined") return;
  window.clearTimeout(state.routeSnapshotTimer);
  state.routeSnapshotTimer = null;
}
function flushRouteSnapshotNow(ctx, state) {
  clearScheduledRouteSnapshot(state);
  state.routeSnapshotDirty = false;
  publishRouteSnapshot(ctx, state);
}
function scheduleRouteSnapshot(ctx, state) {
  state.routeSnapshotDirty = true;
  if (state.routeSnapshotTimer !== null || typeof window === "undefined") return;
  state.routeSnapshotTimer = window.setTimeout(() => {
    state.routeSnapshotTimer = null;
    if (!state.routeSnapshotDirty) return;
    state.routeSnapshotDirty = false;
    publishRouteSnapshot(ctx, state);
  }, ROUTE_SNAPSHOT_FLUSH_MS);
}
function transitionOwnedFailure(ctx, state, error, diagnosticEvent) {
  if (state.failedAfterOwnership) {
    scheduleRouteSnapshot(ctx, state);
    return;
  }
  state.failedAfterOwnership = true;
  state.ready = false;
  state.owned = true;
  flushRouteSnapshotNow(ctx, state);
  const message = error instanceof Error ? error.message : String(error);
  state.updateUi?.({ state: "owned-failed", ownsRenderClass: true, transport: state.host?.transportKind ?? null, lastError: message });
  recordBrowserImplantDiagnostic("entrophon-route", diagnosticEvent, { error: message });
}
function noteBrowserEntrophonLegacyFallback(ctx, reason = "pre-ready") {
  const state = runtimes.get(ctx);
  if (!state) return;
  state.legacyFallbacks++;
  state.lastLegacyFallbackReason = reason;
  scheduleRouteSnapshot(ctx, state);
}
function reserveBrowserEntrophonVoice(ctx, intendedStartTimeSec) {
  const state = runtimes.get(ctx);
  if (!state?.owned) return 0;
  const token = state.token++ >>> 0 || (state.token = 1);
  state.host?.observeInputAge((ctx.currentTime - intendedStartTimeSec) * 1e3);
  const targetFrame = Math.round(intendedStartTimeSec * ctx.sampleRate) + LIVE_TRANSPORT_LEAD_FRAMES;
  if (!state.ready || !state.host?.tryReserveAttack(token, targetFrame, ENTROPHON_MAX_UNITS_PER_BODY, 1)) {
    state.failed++;
    scheduleRouteSnapshot(ctx, state);
    return -1;
  }
  return token;
}
function cancelUnsubmittedBrowserEntrophonVoice(ctx, token) {
  if (token > 0) runtimes.get(ctx)?.host?.cancelUnsubmitted(token);
}
function trySubmitBrowserEntrophonVoice(ctx, plan) {
  const state = runtimes.get(ctx);
  if (!state || !state.ready || !state.host) {
    if (state?.owned) {
      state.failed++;
      transitionOwnedFailure(ctx, state, "Entrophon C11 host lost readiness after ownership", "owned-readiness-lost");
      return { owned: true, submitted: false, token: null, reason: "owned-failed" };
    }
    return { owned: false, submitted: false, token: null, reason: "not-ready" };
  }
  const host = state.host;
  const auxRouteMask = host.resolveAuxRouteMask(plan.auxTargets);
  if (auxRouteMask < 0) {
    state.failed++;
    scheduleRouteSnapshot(ctx, state);
    return { owned: true, submitted: false, token: null, reason: "aux-route-capacity" };
  }
  const token = plan.reservationToken ?? reserveBrowserEntrophonVoice(ctx, plan.intendedStartTimeSec);
  if (token <= 0) return { owned: true, submitted: false, token: null, reason: "ingress-full" };
  const targetFrame = host.reservedFrame(token);
  if (plan.onEnded) host.onFinished(token, plan.onEnded);
  try {
    const record = state.encoder.encode({ ...plan, token, epoch: host.epoch, frame: targetFrame, auxRouteMask });
    const sent = host.trySubmitRecord(record);
    if (!sent) {
      state.failed++;
      scheduleRouteSnapshot(ctx, state);
      return { owned: true, submitted: false, token, reason: "ingress-full" };
    }
    state.submitted++;
    scheduleRouteSnapshot(ctx, state);
    return { owned: true, submitted: true, token, reason: "submitted" };
  } catch (error) {
    host.cancelUnsubmitted(token);
    state.failed++;
    transitionOwnedFailure(ctx, state, error, "owned-submit-failed");
    return { owned: true, submitted: false, token, reason: "owned-failed" };
  }
}

// src/features/xensonar/audio/scheduledTonePlaybackBoundary.ts
var noopRecordCount = () => void 0;
var noopRecordAdaptiveAction = () => void 0;
var BURST_TRANSIENT_MAX_CATCHUP_SEC = 0.02;
function resolveEffectiveToneLatenessSec(source, hasOriginalIntent, maxLatenessSec) {
  return hasOriginalIntent && (source === "wave" || source === "particle") ? Math.min(maxLatenessSec, BURST_TRANSIENT_MAX_CATCHUP_SEC) : maxLatenessSec;
}
function retainPostAdmissionReject(transientRuntime, ticket) {
  if (transientRuntime.retainRejectedAdmission) {
    transientRuntime.retainRejectedAdmission(ticket);
    return;
  }
  transientRuntime.releaseVoice(ticket);
}
function resolveTargetDestinations(targetDestinations) {
  return Array.isArray(targetDestinations) ? targetDestinations : targetDestinations ? [targetDestinations] : [];
}
function admitScheduledTone(deps, request2, recordCount) {
  const activeCount = deps.activeScheduledTonesRef.current.length;
  const now = deps.ctx.currentTime + request2.offset;
  let ticket = null;
  let overloadSoftening = 1;
  let gainScale = 1;
  let auxTargets = resolveTargetDestinations(request2.targetDestinations);
  if (request2.options?.plan && request2.options?.source) {
    ticket = deps.transientRuntime.admitVoice(request2.options.plan, request2.options.prominence ?? 1);
    if (!ticket) {
      recordCount("scheduled-tone-oscillator", "voice-rejected", 1);
      return null;
    }
    overloadSoftening = ticket.plan.envelopeScale;
    gainScale = ticket.plan.gainScale;
    try {
      auxTargets = deps.transientRuntime.pickTargets(auxTargets, ticket);
    } catch (error) {
      deps.transientRuntime.releaseVoice(ticket);
      throw error;
    }
  } else {
    const fallbackLoad = activeCount >= 72 ? 1.35 : 1;
    overloadSoftening = fallbackLoad;
    if (activeCount >= 120) {
      recordCount("scheduled-tone-oscillator", "voice-rejected", 1);
      return null;
    }
    if (activeCount >= 92) auxTargets = auxTargets.slice(0, 1);
    else if (activeCount >= 72) auxTargets = auxTargets.slice(0, 2);
  }
  return { now, ticket, overloadSoftening, gainScale, auxTargets };
}
function playLegacyScheduledToneWithLifecycle(deps, request2) {
  const forcePressureTelemetry = request2.options?.source === "wave" && isEntrophonWaveVoiceActive();
  const isSilentHotPathSource = request2.options?.source ? deps.silentHotPathSources?.[request2.options.source] === true && !forcePressureTelemetry : false;
  const recordCount = isSilentHotPathSource ? noopRecordCount : deps.recordCount ?? recordAudioPressureCount;
  const recordAdaptiveAction = isSilentHotPathSource ? noopRecordAdaptiveAction : deps.recordAdaptiveAction ?? recordAudioPressureAdaptiveAction;
  const admission = admitScheduledTone(deps, request2, recordCount);
  if (!admission) return false;
  const { now, ticket, overloadSoftening, gainScale, auxTargets } = admission;
  const heldWave = request2.options?.source === "wave" && (request2.options?.heldLong === true || deps.heldLong === true);
  const actualDur = heldWave ? request2.dur * 6 : request2.dur;
  const attackDur = Math.min(0.032, Math.max(5e-3, actualDur * 0.18 * overloadSoftening));
  const releaseDur = Math.min(0.14, Math.max(0.03, actualDur * 0.42 * overloadSoftening));
  const maxLatenessSec = Math.max(0.018, Math.min(0.09, actualDur * 0.4 + attackDur));
  const originalIntent = request2.options?.intendedStartTimeSec;
  const hasOriginalIntent = originalIntent !== void 0;
  const validityStartTimeSec = originalIntent ?? now;
  const effectiveMaxLatenessSec = resolveEffectiveToneLatenessSec(
    request2.options?.source,
    hasOriginalIntent,
    maxLatenessSec
  );
  if (!isAudioEventValid(deps.ctx, validityStartTimeSec, effectiveMaxLatenessSec)) {
    deps.transientRuntime.releaseVoice(ticket);
    recordCount("scheduled-tone-oscillator", "voice-rejected", 1);
    recordAdaptiveAction("safe-envelope-stale-dropped", 1);
    return false;
  }
  const graph = createScheduledToneGraph();
  const { own } = graph;
  let cleanup = null;
  try {
    recordCount("scheduled-tone-oscillator", "voice-admitted", 1);
    const mainOutput = deps.getMainOutput(deps.ctx);
    const osc = own(deps.ctx.createOscillator());
    const gain = own(deps.ctx.createGain());
    const filter = own(deps.ctx.createBiquadFilter());
    osc.type = request2.type;
    osc.frequency.value = request2.freq;
    const envelope = safeApplyAttack({
      param: gain.gain,
      audioCtx: deps.ctx,
      intendedStartTime: validityStartTimeSec,
      attackDurationSec: attackDur,
      peakValue: Math.max(2e-4, request2.volume * gainScale)
    });
    if (envelope.usedCatchUpRamp) {
      recordAdaptiveAction("safe-envelope-catchup-ramped", 1);
    }
    const safeStart = envelope.safeStartTime;
    const peakAt = envelope.actualPeakTime;
    const isWaveSource = request2.options?.source === "wave";
    const useDecayEnvelope = isWaveSource;
    const releaseStart = useDecayEnvelope ? peakAt : Math.max(peakAt + 6e-3, safeStart + Math.max(attackDur + 6e-3, actualDur - releaseDur));
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(request2.cutoff ?? 2400, safeStart);
    filter.Q.setValueAtTime(request2.q ?? 1, safeStart);
    const releaseEnd = useDecayEnvelope ? safeApplyExponentialRelease({
      param: gain.gain,
      audioCtx: deps.ctx,
      releaseStartTime: safeStart + actualDur,
      releaseDurationSec: Math.max(0.01, releaseDur * 0.45),
      startValue: Math.max(2e-4, request2.volume * gainScale)
    }) : (() => {
      gain.gain.setTargetAtTime(1e-4, releaseStart, Math.max(0.01, releaseDur * 0.34));
      return releaseStart + releaseDur;
    })();
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(mainOutput);
    auxTargets.forEach((target) => {
      if (target && target !== mainOutput) gain.connect(target);
    });
    const activeTone = { osc, gain, filter, ticket, holdOwner: heldWave ? "wave-sustain" : void 0 };
    const stopAt = releaseEnd + 0.08;
    cleanup = registerScheduledToneLifecycle({
      activeScheduledTonesRef: deps.activeScheduledTonesRef,
      transientRuntime: deps.transientRuntime,
      activeTone,
      disconnect: graph.dispose
    });
    osc.onended = cleanup;
    recordCount("scheduled-tone-oscillator", "oscillator-start", 1);
    recordCount("scheduled-tone-oscillator", "gain-node-create", 1);
    recordCount("scheduled-tone-oscillator", "filter-node-create", 1);
    osc.start(safeStart);
    osc.stop(stopAt);
    return true;
  } catch (error) {
    if (cleanup) cleanup();
    else {
      try {
        deps.transientRuntime.releaseVoice(ticket);
      } finally {
        graph.dispose();
      }
    }
    throw error;
  }
}
function playScheduledToneWithLifecycle(deps, request2) {
  if (deps.ctx.state === "closed" || !Number.isFinite(request2.freq) || request2.freq <= 0 || !Number.isFinite(request2.dur) || request2.dur <= 0 || !Number.isFinite(request2.offset) || !Number.isFinite(request2.volume) || request2.volume <= 0 || request2.q !== void 0 && !Number.isFinite(request2.q) || request2.cutoff !== void 0 && !Number.isFinite(request2.cutoff) || request2.options?.intendedStartTimeSec !== void 0 && !Number.isFinite(request2.options.intendedStartTimeSec))
    return false;
  if (request2.options?.source !== "wave" || !isEntrophonWaveVoiceActive()) {
    return playLegacyScheduledToneWithLifecycle(deps, request2);
  }
  const heldWave = request2.options?.source === "wave" && (request2.options?.heldLong === true || deps.heldLong === true);
  const reservationToken = !heldWave && !deps.submitEntrophonC11 ? reserveBrowserEntrophonVoice(deps.ctx, request2.options?.intendedStartTimeSec ?? deps.ctx.currentTime + request2.offset) : 0;
  if (reservationToken < 0) return true;
  try {
    const forcePressureTelemetry = reservationToken === 0 && request2.options?.source === "wave" && isEntrophonWaveVoiceActive();
    const isSilentHotPathSource = request2.options?.source ? deps.silentHotPathSources?.[request2.options.source] === true && !forcePressureTelemetry : false;
    const recordCount = isSilentHotPathSource ? noopRecordCount : deps.recordCount ?? recordAudioPressureCount;
    const recordAdaptiveAction = isSilentHotPathSource ? noopRecordAdaptiveAction : deps.recordAdaptiveAction ?? recordAudioPressureAdaptiveAction;
    const admission = admitScheduledTone(deps, request2, recordCount);
    if (!admission) return false;
    const { now, ticket, overloadSoftening, gainScale, auxTargets } = admission;
    const actualDur = heldWave ? request2.dur * 6 : request2.dur;
    const state = getEntrophonRuntime(deps.ctx);
    const runtimeNowMs = readRuntimeNowMs();
    const prominence = request2.options?.prominence ?? 1;
    const preVoicePressure = reservationToken > 0 ? 0 : Math.max(resolveEntrophonWaveRuntimePressure(state, runtimeNowMs), ticket?.plan.load ?? 0);
    if (shouldRejectEntrophonWaveForChordBurst({
      state,
      pressure: preVoicePressure,
      prominence,
      offsetSec: Math.max(0, request2.offset),
      nowMs: runtimeNowMs
    })) {
      retainPostAdmissionReject(deps.transientRuntime, ticket);
      recordCount("scheduled-tone-oscillator", "voice-rejected", 1);
      recordAdaptiveAction("transient-dropped-voice", 1);
      return false;
    }
    const microVoice = resolveXensonarMicrotonalVoice({
      surface: "wave",
      freq: request2.freq,
      waveform: request2.type,
      velocity: request2.volume,
      filterFreq: request2.cutoff,
      filterQ: request2.q
    });
    const runtimePressure = preVoicePressure;
    const oscillatorPlan = chooseEntrophonOscillatorFrequencies(microVoice, runtimePressure);
    const chordGainScale = resolveEntrophonWavePressureGainScale(runtimePressure);
    if (oscillatorPlan.pressure >= 0.46) {
      recordAdaptiveAction("transient-reduced-event", 1);
    }
    const attackDur = Math.min(
      Math.max(8e-4, microVoice.attack * overloadSoftening),
      Math.max(4e-3, actualDur * 0.42)
    );
    const releaseDur = Math.min(2.5, Math.max(6e-3, microVoice.release * overloadSoftening));
    const maxLatenessSec = Math.max(0.018, Math.min(0.09, actualDur * 0.4 + attackDur));
    const originalIntent = request2.options?.intendedStartTimeSec;
    const hasOriginalIntent = originalIntent !== void 0;
    const validityStartTimeSec = originalIntent ?? now;
    const effectiveMaxLatenessSec = resolveEffectiveToneLatenessSec(
      request2.options?.source,
      hasOriginalIntent,
      maxLatenessSec
    );
    if (!isAudioEventValid(deps.ctx, validityStartTimeSec, effectiveMaxLatenessSec)) {
      retainPostAdmissionReject(deps.transientRuntime, ticket);
      recordCount("scheduled-tone-oscillator", "voice-rejected", 1);
      recordAdaptiveAction("safe-envelope-stale-dropped", 1);
      return false;
    }
    const normalizationOscillatorCount = oscillatorPlan.baseFreqs.length + oscillatorPlan.colorFreqs.length;
    const audibleColors = oscillatorPlan.colorFreqs.map((freq, index) => ({ freq, level: microVoice.colorGains[index] ?? 0.12 })).filter(({ level }) => level !== 0);
    const delayAmount = microVoice.delayAmount * oscillatorPlan.delayScale;
    const projectedCost = estimateEntrophonWaveRuntimeCost({
      oscillatorCount: oscillatorPlan.baseFreqs.length + audibleColors.length,
      delayActive: delayAmount > 2e-3
    });
    if (reservationToken === 0 && state.activeEntrophonWaveVoiceCost > 0 && state.activeEntrophonWaveVoiceCost + projectedCost > 68) {
      retainPostAdmissionReject(deps.transientRuntime, ticket);
      recordCount("scheduled-tone-oscillator", "voice-rejected", Math.max(1, Math.ceil(projectedCost)));
      recordAdaptiveAction("transient-dropped-voice", 1);
      return false;
    }
    const submitEntrophonC11 = deps.submitEntrophonC11 ?? trySubmitBrowserEntrophonVoice;
    const noteEntrophonLegacy = deps.noteEntrophonLegacyFallback ?? noteBrowserEntrophonLegacyFallback;
    const waveformCode = { sine: 0, triangle: 1, sawtooth: 2, square: 3 }[microVoice.waveform];
    const filterCode = { lowpass: 0, highpass: 1, bandpass: 2, notch: 3 }[microVoice.filterType];
    if (heldWave) {
      noteEntrophonLegacy(deps.ctx, "held-special-path");
    } else if (waveformCode !== void 0 && filterCode !== void 0) {
      const bendMul = Math.pow(2, microVoice.pitchBend / 12);
      const filterPeak = Math.max(80, Math.min(19e3, microVoice.filterFreq * (1 + microVoice.filterEnvAmount * 1.45)));
      const sr = deps.ctx.sampleRate;
      const releaseStartSec = Math.max(
        attackDur + 4e-3,
        Math.max(attackDur + 6e-3, actualDur - Math.min(actualDur * 0.42, releaseDur * 0.35))
      );
      const releaseSec = Math.max(8e-3, releaseDur);
      const stopAfterSec = releaseStartSec + releaseSec + 0.08 + delayAmount * 0.4;
      const filterAttackSec = Math.max(3e-3, attackDur);
      const filterDecaySec = Math.max(filterAttackSec + 1 / sr, Math.max(0.012, microVoice.filterDecay));
      let c11TicketReleased = false;
      const releaseC11Ticket = () => {
        if (c11TicketReleased) return;
        c11TicketReleased = true;
        deps.transientRuntime.releaseVoice(ticket);
      };
      const c11 = submitEntrophonC11(deps.ctx, {
        reservationToken: reservationToken > 0 ? reservationToken : void 0,
        onEnded: releaseC11Ticket,
        intendedStartTimeSec: validityStartTimeSec,
        auxTargets,
        waveform: waveformCode,
        filterType: filterCode,
        baseFreqs: oscillatorPlan.baseFreqs,
        colorFreqs: audibleColors.map((color) => color.freq),
        colorGains: audibleColors.map((color) => color.level),
        peakGain: Math.max(2e-4, request2.volume * gainScale * microVoice.gainScale * chordGainScale),
        sustainGain: Math.max(1e-4, request2.volume * gainScale * microVoice.gainScale * chordGainScale * microVoice.sustain),
        attackFrames: Math.max(1, Math.round(attackDur * sr)),
        decayFrames: Math.max(0, Math.round(Math.max(5e-3, microVoice.decay) * sr)),
        releaseStartFrames: Math.max(1, Math.round(releaseStartSec * sr)),
        releaseFrames: Math.max(1, Math.round(releaseSec * sr)),
        stopAfterFrames: Math.max(2, Math.round(stopAfterSec * sr)),
        pitchBendMul: Math.abs(microVoice.pitchBend) > 1e-4 ? bendMul : 1,
        pitchBendFrames: Math.abs(microVoice.pitchBend) > 1e-4 ? Math.max(1, Math.round(Math.max(2e-3, microVoice.pitchBendTime) * sr)) : 0,
        filterStartHz: microVoice.filterFreq,
        filterPeakHz: filterPeak,
        filterEndHz: Math.max(70, microVoice.filterFreq * 0.62),
        filterAttackFrames: Math.max(1, Math.round(filterAttackSec * sr)),
        filterDecayFrames: Math.max(2, Math.round(filterDecaySec * sr)),
        filterQ: microVoice.filterQ,
        preDriveGain: 0.62 + microVoice.distortion * 0.28,
        driveAmount: microVoice.drive,
        bodyFreqHz: Math.max(80, microVoice.tunedFreq * 1.5),
        bodyQ: 3.2,
        bodyGain: 0.08 + microVoice.reverbAmount * 0.14 + microVoice.colorAmount * 0.04,
        delayFrames: delayAmount > 2e-3 ? Math.max(1, Math.round((0.08 + microVoice.reverbAmount * 0.08) * sr)) : 0,
        delayWetGain: delayAmount > 2e-3 ? delayAmount * 0.16 : 0,
        delayFeedback: delayAmount > 2e-3 ? Math.min(0.42, delayAmount * 0.38) : 0,
        normalizationGain: 1 / Math.max(1, normalizationOscillatorCount * 0.7)
      });
      if (c11.owned) {
        if (!c11.submitted) {
          releaseC11Ticket();
          recordCount("scheduled-tone-oscillator", "voice-rejected", 1);
          return true;
        }
        recordCount("scheduled-tone-oscillator", "voice-admitted", 1);
        return true;
      }
      noteEntrophonLegacy(deps.ctx, "pre-ready");
    }
    const graph = createScheduledToneGraph();
    const { own } = graph;
    let cleanup = null;
    try {
      recordCount("scheduled-tone-oscillator", "voice-admitted", 1);
      const mainOutput = deps.getMainOutput(deps.ctx);
      const bendMul = Math.pow(2, microVoice.pitchBend / 12);
      const applyPitchBend = (osc2, oscFreq, startTime) => {
        osc2.frequency.setValueAtTime(oscFreq, startTime);
        if (Math.abs(microVoice.pitchBend) > 1e-4) {
          osc2.frequency.exponentialRampToValueAtTime(
            Math.max(10, oscFreq * bendMul),
            startTime + Math.max(2e-3, microVoice.pitchBendTime)
          );
        }
      };
      const baseOscs = oscillatorPlan.baseFreqs.map((oscFreq) => {
        const osc2 = own(deps.ctx.createOscillator());
        osc2.type = microVoice.waveform;
        return { osc: osc2, freq: oscFreq, level: 1, role: "base" };
      });
      const colorOscs = audibleColors.map(({ freq: oscFreq, level }) => {
        const osc2 = own(deps.ctx.createOscillator());
        osc2.type = "square";
        return { osc: osc2, freq: oscFreq, level, role: "color" };
      });
      const voiceOscs = [...baseOscs, ...colorOscs];
      const osc = voiceOscs[0]?.osc;
      if (!osc) throw new Error("Entrophon voice has no base oscillator");
      const gain = own(deps.ctx.createGain());
      const preDrive = own(deps.ctx.createGain());
      const drive = own(deps.ctx.createWaveShaper());
      const filter = own(deps.ctx.createBiquadFilter());
      const bodyBand = own(deps.ctx.createBiquadFilter());
      const bodyBandGain = own(deps.ctx.createGain());
      const envelope = safeApplyAttack({
        param: gain.gain,
        audioCtx: deps.ctx,
        intendedStartTime: validityStartTimeSec,
        attackDurationSec: attackDur,
        peakValue: Math.max(2e-4, request2.volume * gainScale * microVoice.gainScale * chordGainScale)
      });
      if (envelope.usedCatchUpRamp) {
        recordAdaptiveAction("safe-envelope-catchup-ramped", 1);
      }
      const safeStart = envelope.safeStartTime;
      const peakAt = envelope.actualPeakTime;
      const isWaveSource = request2.options?.source === "wave";
      const useDecayEnvelope = isWaveSource || microVoice.decay > 5e-3;
      const sustainLevel = Math.max(
        1e-4,
        request2.volume * gainScale * microVoice.gainScale * chordGainScale * microVoice.sustain
      );
      if (useDecayEnvelope) {
        gain.gain.linearRampToValueAtTime(sustainLevel, peakAt + Math.max(5e-3, microVoice.decay));
      }
      const releaseStart = Math.max(
        peakAt + 4e-3,
        safeStart + Math.max(attackDur + 6e-3, actualDur - Math.min(actualDur * 0.42, releaseDur * 0.35))
      );
      drive.curve = makeXensonarEngineDriveCurve(microVoice.drive);
      drive.oversample = "2x";
      preDrive.gain.setValueAtTime(0.62 + microVoice.distortion * 0.28, safeStart);
      filter.type = microVoice.filterType;
      filter.frequency.setValueAtTime(microVoice.filterFreq, safeStart);
      const filterPeak = Math.max(80, Math.min(19e3, microVoice.filterFreq * (1 + microVoice.filterEnvAmount * 1.45)));
      filter.frequency.exponentialRampToValueAtTime(filterPeak, safeStart + Math.max(3e-3, attackDur));
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(70, microVoice.filterFreq * 0.62),
        safeStart + Math.max(0.012, microVoice.filterDecay)
      );
      filter.Q.setValueAtTime(microVoice.filterQ, safeStart);
      bodyBand.type = "bandpass";
      bodyBand.frequency.setValueAtTime(Math.max(80, microVoice.tunedFreq * 1.5), safeStart);
      bodyBand.Q.setValueAtTime(3.2, safeStart);
      bodyBandGain.gain.setValueAtTime(0.08 + microVoice.reverbAmount * 0.14 + microVoice.colorAmount * 0.04, safeStart);
      const releaseEnd = safeApplyExponentialRelease({
        param: gain.gain,
        audioCtx: deps.ctx,
        releaseStartTime: releaseStart,
        releaseDurationSec: Math.max(8e-3, releaseDur),
        startValue: Math.max(2e-4, useDecayEnvelope ? sustainLevel : request2.volume * gainScale * chordGainScale)
      });
      const baseGain = own(deps.ctx.createGain());
      baseGain.gain.setValueAtTime(1 / Math.max(1, normalizationOscillatorCount * 0.7), safeStart);
      baseGain.connect(preDrive);
      baseGain.connect(bodyBand);
      for (const { osc: voiceOsc } of baseOscs) voiceOsc.connect(baseGain);
      for (const { osc: voiceOsc, level } of colorOscs) {
        const colorGain = own(deps.ctx.createGain());
        colorGain.gain.setValueAtTime(level / Math.max(1, normalizationOscillatorCount * 0.7), safeStart);
        voiceOsc.connect(colorGain);
        colorGain.connect(preDrive);
        colorGain.connect(bodyBand);
      }
      preDrive.connect(drive);
      drive.connect(filter);
      bodyBand.connect(bodyBandGain);
      bodyBandGain.connect(gain);
      filter.connect(gain);
      gain.connect(mainOutput);
      let delayNode = null;
      let delayGain = null;
      let delayFeedback = null;
      if (delayAmount > 2e-3) {
        delayNode = own(deps.ctx.createDelay(1.6));
        delayGain = own(deps.ctx.createGain());
        delayFeedback = own(deps.ctx.createGain());
        delayNode.delayTime.setValueAtTime(0.08 + microVoice.reverbAmount * 0.08, safeStart);
        delayGain.gain.setValueAtTime(delayAmount * 0.16, safeStart);
        delayFeedback.gain.setValueAtTime(Math.min(0.42, delayAmount * 0.38), safeStart);
        gain.connect(delayNode);
        delayNode.connect(delayFeedback);
        delayFeedback.connect(delayNode);
        delayNode.connect(delayGain);
        delayGain.connect(mainOutput);
      }
      auxTargets.forEach((target) => {
        if (target && target !== mainOutput) gain.connect(target);
      });
      const activeTone = { osc, gain, filter, ticket, holdOwner: heldWave ? "wave-sustain" : void 0 };
      const stopAt = releaseEnd + 0.08 + delayAmount * 0.4;
      state.activeEntrophonWaveVoiceCost += projectedCost;
      let releasedEntrophonCost = false;
      const releaseEntrophonRuntimeCost = () => {
        if (releasedEntrophonCost) return;
        releasedEntrophonCost = true;
        state.activeEntrophonWaveVoiceCost = Math.max(0, state.activeEntrophonWaveVoiceCost - projectedCost);
      };
      cleanup = registerScheduledToneLifecycle({
        activeScheduledTonesRef: deps.activeScheduledTonesRef,
        transientRuntime: deps.transientRuntime,
        activeTone,
        disconnect: () => {
          releaseEntrophonRuntimeCost();
          graph.dispose();
        }
      });
      osc.onended = cleanup;
      recordCount("scheduled-tone-oscillator", "oscillator-start", voiceOscs.length);
      recordCount(
        "scheduled-tone-oscillator",
        "gain-node-create",
        1 + colorOscs.length + (delayAmount > 2e-3 ? 2 : 0) + 3
      );
      recordCount("scheduled-tone-oscillator", "filter-node-create", 2);
      voiceOscs.forEach(({ osc: voiceOsc, freq }) => {
        applyPitchBend(voiceOsc, freq, safeStart);
        voiceOsc.start(safeStart);
        voiceOsc.stop(stopAt);
      });
      rememberEntrophonWaveStart({ state, cost: projectedCost, nowMs: runtimeNowMs });
      return true;
    } catch (error) {
      if (cleanup) cleanup();
      else {
        try {
          deps.transientRuntime.releaseVoice(ticket);
        } finally {
          graph.dispose();
        }
      }
      throw error;
    }
  } finally {
    cancelUnsubmittedBrowserEntrophonVoice(deps.ctx, reservationToken);
  }
}

// tools/browser-implant/tests/entrophon-cutover.test.ts
var must = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
resetEntrophonSoundConfig();
var legacySentinel = new Error("LEGACY_GRAPH_REACHED");
function makeCtx(onLegacy) {
  return {
    currentTime: 1,
    sampleRate: 48e3,
    state: "running",
    createOscillator() {
      onLegacy();
      throw legacySentinel;
    }
  };
}
function makeDeps(args) {
  return {
    ctx: makeCtx(args.onLegacy),
    activeScheduledTonesRef: { current: [] },
    transientRuntime: {
      admitVoice: () => null,
      pickTargets: (targets) => targets,
      releaseVoice: () => void 0
    },
    getMainOutput: () => ({}),
    heldLong: args.heldLong,
    submitEntrophonC11: args.submit,
    noteEntrophonLegacyFallback: args.note ?? (() => void 0)
  };
}
var request = {
  freq: 220,
  offset: 0,
  dur: 0.18,
  type: "sawtooth",
  volume: 0.2,
  q: 1.1,
  cutoff: 2800,
  options: { source: "wave", prominence: 1 }
};
{
  let submitCalls = 0;
  let legacyTouches = 0;
  const originalSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = ((fn) => {
    fn();
    return 0;
  });
  try {
    const ok = playScheduledToneWithLifecycle(makeDeps({
      heldLong: false,
      onLegacy: () => legacyTouches++,
      submit: () => {
        submitCalls++;
        return { owned: true, submitted: true, token: 1, reason: "submitted" };
      }
    }), request);
    must(ok === true, "normal C11 Entrophon should report handled");
    must(submitCalls === 1, `expected one C11 submit, got ${submitCalls}`);
    must(legacyTouches === 0, `Legacy AudioNode constructor reached after C11 ownership (${legacyTouches})`);
  } finally {
    globalThis.setTimeout = originalSetTimeout;
  }
}
{
  let submitCalls = 0;
  let legacyTouches = 0;
  let reason = "";
  try {
    playScheduledToneWithLifecycle(makeDeps({
      heldLong: false,
      onLegacy: () => legacyTouches++,
      submit: () => {
        submitCalls++;
        return { owned: false, submitted: false, token: null, reason: "not-ready" };
      },
      note: (_ctx, r) => {
        reason = r ?? "";
      }
    }), request);
    throw new Error("expected Legacy graph sentinel");
  } catch (error) {
    must(error === legacySentinel, `unexpected pre-ready error: ${String(error)}`);
  }
  must(submitCalls === 1, "pre-ready normal Entrophon must probe the C11 owner once");
  must(legacyTouches === 1, `pre-ready normal Entrophon must enter Legacy exactly once (${legacyTouches})`);
  must(reason === "pre-ready", `expected pre-ready route reason, got ${reason}`);
}
{
  let submitCalls = 0;
  let legacyTouches = 0;
  let reason = "";
  try {
    playScheduledToneWithLifecycle(makeDeps({
      heldLong: true,
      onLegacy: () => legacyTouches++,
      submit: () => {
        submitCalls++;
        return { owned: true, submitted: true, token: 2, reason: "submitted" };
      },
      note: (_ctx, r) => {
        reason = r ?? "";
      }
    }), request);
    throw new Error("expected held Legacy graph sentinel");
  } catch (error) {
    must(error === legacySentinel, `unexpected held-path error: ${String(error)}`);
  }
  must(submitCalls === 0, `held-special must not submit to C11 without release semantics (${submitCalls})`);
  must(legacyTouches === 1, `held-special must preserve Legacy lifecycle (${legacyTouches})`);
  must(reason === "held-special-path", `expected held-special route reason, got ${reason}`);
}
console.log(JSON.stringify({
  pass: true,
  c11OwnedSkipsLegacy: true,
  preReadyFallsBackLegacy: true,
  heldSpecialPreservesLegacyLifecycle: true
}));
